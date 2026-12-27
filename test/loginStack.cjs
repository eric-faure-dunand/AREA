const assert = require("node:assert/strict");
const { execFileSync, spawnSync } = require("node:child_process");
const { createHash } = require("node:crypto");
const http = require("node:http");
const { verifyBrowser } = require("./loginStackWeb.cjs");

const origin = process.env.WEB_ORIGIN;
const backend = process.env.LOGIN_STACK_BACKEND;
const upstream = process.env.LOGIN_STACK_WEB;
const password = process.env.LOGIN_TEST_PASSWORD;
const testDir = process.argv[2];
const composeArgs = [
  "compose",
  "--env-file",
  "/dev/null",
  "--project-name",
  process.env.LOGIN_STACK_PROJECT,
  "-f",
  "docker-compose.yml",
  "-f",
  process.env.LOGIN_STACK_OVERRIDE,
];
const loginPath = "/api/auth/login";
const refreshPath = "/api/auth/token";
const logoutPath = "/api/auth/logout";
const mobile = { "X-Area-Client": "mobile" };
const sessionExpired = { code: "SESSION_EXPIRED", message: "Session expired" };
const unauthenticated = { code: "UNAUTHENTICATED", message: "Unauthenticated" };
const credentials = { identifier: "LoginDocker", password };
const userId = "c0a8012e-7f6e-4ebe-88a5-184aea10a9ce";
const publicUser = {
  id: userId,
  email: "login-docker@example.test",
  username: credentials.identifier,
  identities: [{ provider: "google" }],
};
const invalidCredentials = {
  code: "INVALID_CREDENTIALS",
  message: "Invalid credentials",
};
const originDenied = {
  code: "CSRF_ORIGIN_DENIED",
  message: "Request origin not allowed",
};
const validationError = {
  code: "VALIDATION_ERROR",
  message: "Invalid request",
};

function compose(args, input) {
  return execFileSync("docker", [...composeArgs, ...args], {
    input,
    encoding: "utf8",
    timeout: 15_000,
  }).trim();
}

function database(sql, variables = []) {
  return compose(
    [
      "exec",
      "-T",
      "db",
      "psql",
      "-U",
      "postgres",
      "-d",
      "area",
      "-XAtq",
      "-v",
      "ON_ERROR_STOP=1",
      ...variables,
    ],
    sql,
  );
}

function prepareAccounts() {
  const hash = compose(
    ["exec", "-T", "-e", "LOGIN_TEST_PASSWORD", "server", "node", "-"],
    `
    require("reflect-metadata");
    const { PasswordService } = require("./dist/src/auth/password/password.service");
    new PasswordService().hash(process.env.LOGIN_TEST_PASSWORD)
      .then(hash => process.stdout.write(hash));
  `,
  );
  database(
    `
    INSERT INTO users (id, email, username, password_hash, confirmed) VALUES
      (:'user_id', 'login-docker@example.test', 'LoginDocker', :'password_hash', true);
    INSERT INTO users (email, username, password_hash, confirmed) VALUES
      ('pending-docker@example.test', 'PendingDocker', :'password_hash', false),
      ('oidc-docker@example.test', 'OidcDocker', NULL, true);
    INSERT INTO external_identities (user_id, provider, sub) VALUES
      (:'user_id', 'google', 'subject-docker-prive');
  `,
    ["-v", `user_id=${userId}`, "-v", `password_hash=${hash}`],
  );
  const role = compose(
    ["exec", "-T", "server", "node", "-"],
    `
    const { Pool } = require("pg");
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    pool.query("SELECT current_user").then(({ rows }) => {
      process.stdout.write(rows[0].current_user);
    }).finally(() => pool.end());
  `,
  );
  assert.equal(role, "area_server");
  return hash;
}

function sessionCounts() {
  return database(
    "SELECT (SELECT count(*) FROM sessions), (SELECT count(*) FROM session_refresh_tokens);",
  );
}

// Le transport HTTP natif ne rajoute pas les en-têtes Fetch Metadata du navigateur.
function post(path, body, headers) {
  return new Promise((resolve, reject) => {
    const request = http.request(
      backend + path,
      {
        method: "POST",
        headers: { "content-type": "application/json", ...headers },
        signal: AbortSignal.timeout(10_000),
      },
      (response) => {
        let payload = "";
        response.setEncoding("utf8");
        response.on("data", (chunk) => {
          payload += chunk;
        });
        response.on("error", reject);
        response.on("end", () => {
          try {
            resolve({
              status: response.statusCode,
              headers: response.headers,
              body: payload === "" ? null : JSON.parse(payload),
            });
          } catch {
            reject(new Error("Réponse de session non JSON."));
          }
        });
      },
    );
    request.on("error", reject);
    request.end(typeof body === "string" ? body : JSON.stringify(body));
  });
}

async function assertRefused(
  body,
  headers,
  status,
  expected,
  path = loginPath,
) {
  const response = await post(path, body, headers);
  assert.equal(response.status, status);
  assert.equal(response.headers["cache-control"], "no-store");
  assert.deepEqual(response.body, expected);
  assert.equal(response.headers["set-cookie"], undefined);
}

async function verifyRefusals() {
  for (const identifier of [
    "UnknownDocker",
    "OidcDocker",
    credentials.identifier,
  ]) {
    await assertRefused(
      { identifier, password: "mot-de-passe-incorrect-factice" },
      mobile,
      401,
      invalidCredentials,
    );
  }
  await assertRefused(
    { ...credentials, identifier: "PendingDocker" },
    mobile,
    403,
    {
      code: "ACCOUNT_NOT_CONFIRMED",
      message: "Account not confirmed",
    },
  );
  await assertRefused(credentials, {}, 403, originDenied);
  await assertRefused(
    credentials,
    { ...mobile, Origin: "https://other.example.test" },
    403,
    originDenied,
  );
  await assertRefused(
    credentials,
    { ...mobile, "Sec-Fetch-Site": "cross-site" },
    403,
    originDenied,
  );
  await assertRefused(
    credentials,
    { ...mobile, Cookie: "area_refresh=marqueur-factice" },
    400,
    validationError,
  );
  await assertRefused(
    JSON.stringify(credentials).slice(0, -1),
    mobile,
    400,
    validationError,
  );
  await verifyProfile(undefined, 401);
  await verifyPrivateGet("/api/services", undefined, 401, unauthenticated);
  await assertRefused(
    undefined,
    { Origin: origin },
    401,
    unauthenticated,
    logoutPath,
  );
  console.log(
    "OK : /api/me, /api/services et /api/auth/logout refusent une requête sans preuve.",
  );
  assert.equal(sessionCounts(), "0|0");
  console.log("OK : refus HTTP expurgés, sans cookie ni session persistée.");
}

async function verifyProfile(accessToken, status) {
  await verifyPrivateGet(
    "/api/me",
    accessToken,
    status,
    status === 200 ? publicUser : unauthenticated,
  );
}

async function verifyPrivateGet(path, accessToken, status, expected) {
  const headers = accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
  const response = await fetch(backend + path, {
    headers,
    signal: AbortSignal.timeout(10_000),
  });
  assert.equal(response.status, status);
  assert.equal(response.headers.get("set-cookie"), null);
  if (status === 200) {
    assert.equal(response.headers.get("cache-control"), "no-store");
  }
  assert.deepEqual(await response.json(), expected);
}

async function verifyRevokedAccess(accessToken) {
  assert.ok(claimsOf(accessToken).exp > Date.now() / 1000);
  await verifyProfile(accessToken, 401);
  await verifyPrivateGet("/api/services", accessToken, 401, unauthenticated);
}

async function mobileSession(path, input) {
  const response = await post(path, input, mobile);
  assert.equal(response.status, 200);
  assert.equal(response.headers["set-cookie"], undefined);
  assert.equal(response.headers["cache-control"], "no-store");
  const { body } = response;
  assert.deepEqual(Object.keys(body).sort(), ["tokens", "user"]);
  assert.deepEqual(body.user, publicUser);
  assert.deepEqual(Object.keys(body.tokens).sort(), [
    "accessToken",
    "expiresIn",
    "refreshToken",
  ]);
  assert.equal(body.tokens.expiresIn, 900);
  assert.ok(body.tokens.accessToken.split(".").length === 3);
  assert.ok(Buffer.from(body.tokens.refreshToken, "base64url").length === 32);
  return body.tokens;
}

function claimsOf(accessToken) {
  return JSON.parse(Buffer.from(accessToken.split(".")[1], "base64url"));
}

function hashRefreshToken(refreshToken) {
  return createHash("sha256").update(refreshToken).digest("hex");
}

function sessionState({ accessToken, refreshToken }) {
  const claims = claimsOf(accessToken);
  const hash = hashRefreshToken(refreshToken);
  const state = database(
    `SELECT s.id, s.expires_at, s.revoked_at IS NOT NULL, t.consumed_at IS NOT NULL
     FROM sessions s JOIN session_refresh_tokens t ON t.session_id = s.id
     WHERE s.user_id = :'user_id' AND t.token_hash = :'token_hash';`,
    ["-v", `user_id=${userId}`, "-v", `token_hash=${hash}`],
  );
  const [id, expiresAt, revoked, consumed] = state.split("|");
  assert.ok(id && id === claims.sid && claims.sub === userId);
  return {
    id,
    expiresAt,
    revoked: revoked === "t",
    consumed: consumed === "t",
  };
}

function beforeRotation(initial) {
  const before = sessionState(initial);
  assert.ok(!before.consumed && !before.revoked);
  return (renewed) => {
    // Deux signatures dans la même seconde peuvent produire le même JWT.
    assert.ok(
      claimsOf(renewed.accessToken).iat >= claimsOf(initial.accessToken).iat,
    );
    assert.ok(initial.refreshToken !== renewed.refreshToken);
    assert.deepEqual(sessionState(initial), { ...before, consumed: true });
    assert.deepEqual(sessionState(renewed), before);
  };
}

function expiredAccessToken(sessionId) {
  // Le serveur de test signe une preuve expirée avec sa clé éphémère.
  return compose(
    ["exec", "-T", "server", "node", "-"],
    `
    const { SignJWT } = require("jose");
    const now = Math.floor(Date.now() / 1000);
    new SignJWT({ sid: ${JSON.stringify(sessionId)} })
      .setProtectedHeader({ alg: "HS256", typ: "area-access+jwt" })
      .setIssuer("area").setAudience("area-api").setSubject("${userId}")
      .setIssuedAt(now - 900).setExpirationTime(now - 1)
      .sign(Buffer.from(process.env.SESSION_SIGNING_KEY, "base64url"))
      .then(token => process.stdout.write(token));
    `,
  );
}

async function verifyMobile(other) {
  const login = { ...credentials, identifier: " LOGIN-DOCKER@EXAMPLE.TEST " };
  const initial = await mobileSession(loginPath, login);
  await verifyProfile(initial.accessToken, 200);
  const verifyRotation = beforeRotation(initial);
  const renewed = await mobileSession(refreshPath, {
    refreshToken: initial.refreshToken,
  });
  verifyRotation(renewed);
  await verifyProfile(renewed.accessToken, 200);
  await assertRefused(
    { refreshToken: initial.refreshToken },
    mobile,
    401,
    sessionExpired,
    refreshPath,
  );
  assert.ok(sessionState(renewed).revoked);
  await verifyRevokedAccess(renewed.accessToken);
  await verifyProfile(other.accessToken, 200);
  await assertRefused(
    { refreshToken: renewed.refreshToken },
    mobile,
    401,
    sessionExpired,
    refreshPath,
  );
  console.log(
    "OK : profil mobile par Bearer, rejeu refusé et JWT révoqué, autre session active.",
  );

  const expired = expiredAccessToken(sessionState(other).id);
  const headers = { ...mobile, Authorization: `Bearer ${expired}` };
  await assertRefused(undefined, headers, 401, unauthenticated, logoutPath);
  assert.ok(!sessionState(other).revoked);
  const body = { refreshToken: other.refreshToken };
  const response = await post(logoutPath, body, headers);
  assert.equal(response.status, 204);
  assert.equal(response.body, null);
  assert.equal(response.headers["cache-control"], "no-store");
  assert.equal(response.headers["set-cookie"], undefined);
  const state = sessionState(other);
  assert.ok(state.revoked && !state.consumed);
  await verifyRevokedAccess(other.accessToken);
  await assertRefused(body, mobile, 401, sessionExpired, refreshPath);
  console.log(
    "OK : JWT expiré seul refusé, déconnexion mobile avec refresh courant et aucun nouveau jeton.",
  );
  return [initial, renewed, other, { accessToken: expired }];
}

async function main() {
  const passwordHash = prepareAccounts();
  await verifyRefusals();
  const other = await mobileSession(loginPath, credentials);
  await verifyProfile(other.accessToken, 200);
  const countConnections = "SELECT count(*) FROM service_connections;";
  assert.equal(database(countConnections), "0");
  await verifyPrivateGet("/api/services", other.accessToken, 200, [
    { serviceId: "github", status: "not_connected", account: null },
    { serviceId: "discord", status: "not_connected", account: null },
    { serviceId: "google", status: "not_connected", account: null },
    { serviceId: "instagram", status: "not_connected", account: null },
    { serviceId: "weather", status: "not_required", account: null },
    { serviceId: "nasa", status: "not_required", account: null },
  ]);
  assert.equal(database(countConnections), "0");
  console.log("OK : NASA et Open-Meteo sans connexion ni clé de chiffrement.");
  const webTokens = await verifyBrowser({
    origin,
    upstream,
    testDir,
    loginPath,
    credentials,
    publicUser,
    sessionCounts,
    beforeRotation,
  });
  assert.ok(sessionState(webTokens[1]).revoked);
  await verifyRevokedAccess(webTokens[1].accessToken);
  await verifyProfile(other.accessToken, 200);
  console.log(
    "OK : JWT web refusé immédiatement après déconnexion, autre session active.",
  );
  await assertRefused(
    { refreshToken: webTokens[1].refreshToken },
    mobile,
    401,
    sessionExpired,
    refreshPath,
  );
  const mobileTokens = await verifyMobile(other);
  assert.equal(sessionCounts(), "3|5");
  assert.equal(
    database("SELECT count(*) FROM sessions WHERE revoked_at IS NULL;"),
    "0",
  );
  const logs = spawnSync(
    "docker",
    [...composeArgs, "logs", "--no-color", "db", "server", "client_web"],
    { encoding: "utf8", timeout: 15_000 },
  );
  assert.equal(logs.status, 0, "Impossible de lire les journaux de la stack.");
  const output = logs.stdout + logs.stderr;
  for (const value of [
    password.trim(),
    passwordHash,
    "mot-de-passe-incorrect-factice",
    "subject-docker-prive",
    publicUser.email,
    publicUser.username,
    userId,
    process.env.SESSION_SIGNING_KEY,
    process.env.DB_ADMIN_PASSWORD,
    process.env.DB_SERVER_PASSWORD,
    ...[...webTokens, ...mobileTokens].map(
      ({ accessToken }) => claimsOf(accessToken).sid,
    ),
    ...[...webTokens, ...mobileTokens].flatMap(
      ({ accessToken, refreshToken }) =>
        refreshToken
          ? [accessToken, refreshToken, hashRefreshToken(refreshToken)]
          : [accessToken],
    ),
  ]) {
    assert.ok(
      !output.includes(value),
      "Valeur sensible présente dans les journaux.",
    );
  }
  console.log(
    "OK : empreintes en base et absence des marqueurs sensibles dans les journaux.",
  );
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
