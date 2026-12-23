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
}

function sessionCounts() {
  return database(
    "SELECT (SELECT count(*) FROM sessions), (SELECT count(*) FROM session_refresh_tokens);",
  );
}

// Le transport HTTP natif ne rajoute pas les en-têtes Fetch Metadata du navigateur.
function postLogin(body, headers) {
  return new Promise((resolve, reject) => {
    const request = http.request(
      backend + loginPath,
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
              body: JSON.parse(payload),
            });
          } catch {
            reject(new Error("Le login ne renvoie pas de JSON valide."));
          }
        });
      },
    );
    request.on("error", reject);
    request.end(typeof body === "string" ? body : JSON.stringify(body));
  });
}

async function assertRefused(body, headers, status, expected) {
  const response = await postLogin(body, headers);
  assert.equal(response.status, status);
  assert.deepEqual(response.body, expected);
  assert.equal(response.headers["set-cookie"], undefined);
}

async function verifyRefusals() {
  const mobile = { "X-Area-Client": "mobile" };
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
  assert.equal(sessionCounts(), "0|0");
  console.log("OK : refus HTTP expurgés, sans cookie ni session persistée.");
}

async function verifyMobile() {
  const response = await postLogin(
    { ...credentials, identifier: " LOGIN-DOCKER@EXAMPLE.TEST " },
    { "X-Area-Client": "mobile" },
  );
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
  console.log("OK : contrat mobile, jetons dans le JSON et aucun cookie.");
  return body.tokens;
}

async function main() {
  prepareAccounts();
  await verifyRefusals();
  const webTokens = await verifyBrowser({
    origin,
    upstream,
    testDir,
    loginPath,
    credentials,
    publicUser,
    sessionCounts,
  });
  const mobileTokens = await verifyMobile();
  assert.equal(sessionCounts(), "2|2");
  const hashes = [webTokens, mobileTokens].map(({ refreshToken }) =>
    createHash("sha256").update(refreshToken).digest("hex"),
  );
  assert.equal(
    database(
      "SELECT count(*) FROM session_refresh_tokens WHERE token_hash IN (:'web_hash', :'mobile_hash');",
      ["-v", `web_hash=${hashes[0]}`, "-v", `mobile_hash=${hashes[1]}`],
    ),
    "2",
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
    "mot-de-passe-incorrect-factice",
    "subject-docker-prive",
    ...[webTokens, mobileTokens].flatMap(({ accessToken, refreshToken }) => [
      accessToken,
      refreshToken,
    ]),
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
