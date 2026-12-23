const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const http = require("node:http");
const https = require("node:https");
const path = require("node:path");
const {
  chromium,
  expect,
} = require("../project/web/node_modules/@playwright/test");

function httpsProxy(upstream, testDir, loginPath, loginBodies) {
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

async function verifyBrowser({
  origin,
  upstream,
  testDir,
  loginPath,
  credentials,
  publicUser,
  sessionCounts,
}) {
  const loginBodies = [];
  const proxy = httpsProxy(upstream, testDir, loginPath, loginBodies);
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

    const headerCookies = await response.headerValues("set-cookie");
    assert.equal(headerCookies.length, 2);
    assert.ok(headerCookies.every((cookie) => !/;\s*Domain=/i.test(cookie)));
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
    }
    const currentUser = await context.request.get(`${origin}/api/me`);
    console.log(
      `OBSERVÉ : GET /api/me après connexion répond ${currentUser.status()}.`,
    );
    assert.equal(sessionCounts(), "1|1");
    console.log(
      "OK : vrai formulaire web, origine HTTPS, profil public et cookies sécurisés.",
    );
    return {
      accessToken: cookies.get("area_session").value,
      refreshToken: cookies.get("area_refresh").value,
    };
  } finally {
    await browser?.close();
    await new Promise((resolve) => proxy.close(resolve));
  }
}

module.exports = { verifyBrowser };
