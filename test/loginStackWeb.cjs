const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const http = require("node:http");
const https = require("node:https");
const path = require("node:path");
const {
  chromium,
  expect,
} = require("../project/web/node_modules/@playwright/test");

function httpsProxy(upstream, testDir, loginPath, loginBodies, exchanges) {
  return https.createServer(
    {
      key: readFileSync(path.join(testDir, "key.pem")),
      cert: readFileSync(path.join(testDir, "cert.pem")),
    },
    (request, response) => {
      if (request.method === "POST" && request.url === loginPath) {
        const chunks = [];
        request.on("data", (chunk) => chunks.push(chunk));
        request.on("end", () =>
          loginBodies.push(Buffer.concat(chunks).toString("utf8")),
        );
      }
      const forwarded = http.request(
        upstream + request.url,
        {
          method: request.method,
          headers: { ...request.headers, "x-forwarded-proto": "https" },
        },
        (reply) => {
          if (request.method === "POST") {
            exchanges.set(request.url, {
              origin: request.headers.origin,
              status: reply.statusCode,
              cache: reply.headers["cache-control"],
              cookies: reply.headers["set-cookie"],
            });
          }
          response.writeHead(reply.statusCode, reply.headers);
          reply.pipe(response);
        },
      );
      forwarded.on("error", () => {
        response.writeHead(502);
        response.end();
      });
      request.pipe(forwarded);
    },
  );
}

async function sessionCookies(context, headers) {
  assert.equal(headers.length, 2);
  assert.ok(headers.every((cookie) => !/;\s*Domain=/i.test(cookie)));
  const cookies = new Map(
    (await context.cookies()).map((cookie) => [cookie.name, cookie]),
  );
  for (const [name, cookiePath] of [
    ["area_session", "/api"],
    ["area_refresh", "/api/auth"],
  ]) {
    const cookie = cookies.get(name);
    assert.ok(cookie?.httpOnly && cookie.secure && cookie.sameSite === "Lax");
    assert.equal(cookie.path, cookiePath);
    assert.ok(
      headers.some((header) => header.startsWith(`${name}=${cookie.value};`)),
    );
  }
  return {
    accessToken: cookies.get("area_session").value,
    refreshToken: cookies.get("area_refresh").value,
  };
}

async function verifyBrowser({
  origin,
  upstream,
  testDir,
  loginPath,
  credentials,
  publicUser,
  sessionCounts,
  beforeRotation,
}) {
  const loginBodies = [];
  const exchanges = new Map();
  const proxy = httpsProxy(
    upstream,
    testDir,
    loginPath,
    loginBodies,
    exchanges,
  );
  await new Promise((resolve, reject) => {
    proxy.once("error", reject);
    proxy.listen(Number(new URL(origin).port), "127.0.0.1", resolve);
  });
  let browser;
  try {
    browser = await chromium.launch();
    const context = await browser.newContext({
      locale: "fr-FR",
      ignoreHTTPSErrors: true,
    });
    const page = await context.newPage();
    await page.goto(`${origin}/login`);

    await page
      .getByLabel("Adresse e-mail ou nom d’utilisateur")
      .fill(credentials.identifier);
    const passwordInput = page.getByLabel("Mot de passe", { exact: true });
    await passwordInput.fill("mot-de-passe-incorrect-factice");
    await page.getByRole("button", { name: "Se connecter" }).click();
    await expect(page.getByRole("alert")).toHaveText(
      "Identifiant ou mot de passe incorrect.",
    );
    assert.equal(sessionCounts(), "0|0");

    await passwordInput.fill(credentials.password);
    const responsePromise = page.waitForResponse(
      (response) =>
        response.url() === origin + loginPath &&
        response.request().method() === "POST",
    );
    await page.getByRole("button", { name: "Se connecter" }).click();
    const response = await responsePromise;
    assert.equal(response.status(), 200);
    assert.equal(await response.request().headerValue("origin"), origin);
    const sent = JSON.parse(loginBodies.at(-1));
    assert.deepEqual(Object.keys(sent).sort(), ["identifier", "password"]);
    assert.ok(
      sent.identifier === credentials.identifier &&
        sent.password === credentials.password,
      "Le formulaire ne transmet pas les identifiants saisis à l'identique.",
    );
    assert.deepEqual(await response.json(), { user: publicUser });
    assert.equal(await response.headerValue("cache-control"), "no-store");
    await expect(
      page.getByText("Connecté en tant que LoginDocker"),
    ).toBeVisible();

    const initial = await sessionCookies(
      context,
      exchanges.get(loginPath).cookies,
    );
    const currentUser = await context.request.get(`${origin}/api/me`);
    console.log(
      `OBSERVÉ : GET /api/me après connexion répond ${currentUser.status()}.`,
    );
    assert.equal(sessionCounts(), "1|1");
    console.log(
      "OK : vrai formulaire web, origine HTTPS, profil public et cookies sécurisés.",
    );

    const verifyRotation = beforeRotation(initial);
    // Sans garde U8, déclencher le POST depuis la page plutôt que simuler un 401.
    const body = await page.evaluate(async () => {
      const response = await fetch("/api/auth/token", {
        method: "POST",
        credentials: "same-origin",
        signal: AbortSignal.timeout(10_000),
      });
      return response.json();
    });
    const refresh = exchanges.get("/api/auth/token");
    assert.equal(refresh.status, 200);
    assert.equal(refresh.origin, origin);
    assert.equal(refresh.cache, "no-store");
    assert.deepEqual(body, { user: publicUser });
    const renewed = await sessionCookies(context, refresh.cookies);
    verifyRotation(renewed);
    assert.equal(sessionCounts(), "1|2");
    console.log(
      "OK : rotation HTTPS et remplacement des deux cookies dans Chromium.",
    );

    await page.getByRole("button", { name: "Se déconnecter" }).click();
    await expect(
      page.getByText("Connecté en tant que LoginDocker"),
    ).toHaveCount(0);
    const logout = exchanges.get("/api/auth/logout");
    assert.equal(logout.status, 204);
    assert.equal(logout.origin, origin);
    assert.equal(logout.cache, "no-store");
    const cleared = logout.cookies;
    assert.equal(cleared.length, 2);
    assert.ok(cleared.every((cookie) => /;\s*Max-Age=0(?:;|$)/i.test(cookie)));
    const remaining = await context.cookies();
    assert.ok(
      !remaining.some(({ name }) =>
        ["area_session", "area_refresh"].includes(name),
      ),
    );
    console.log(
      "OK : déconnexion par le client web et suppression effective des cookies.",
    );
    return [initial, renewed];
  } finally {
    await browser?.close();
    proxy.closeAllConnections();
    await new Promise((resolve) => proxy.close(resolve));
  }
}

module.exports = { verifyBrowser };
