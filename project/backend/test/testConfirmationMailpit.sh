#!/usr/bin/env sh
# Vérifie l'envoi et le parcours inscription-confirmation depuis l'image finale.
set -eu

cd "$(dirname "$0")/.."

TEST_DIR=$(mktemp -d)
NAME="area-confirmation-${TEST_DIR##*.}"
IMAGE="area-backend:$NAME"
# Même version que le service mailpit de docker-compose.yml.
MAILPIT_IMAGE="axllent/mailpit:v1.35.1"
DATABASE_URL="postgresql://area_test:area_test@database:5432/area_test"

cleanup() {
  docker rm -fv "$NAME-backend" "$NAME-mailpit" "$NAME-db" "$NAME-migrate" >/dev/null 2>&1 || true
  docker network rm "$NAME" >/dev/null 2>&1 || true
  docker image rm "$IMAGE" "$IMAGE-migrate" >/dev/null 2>&1 || true
  rmdir "$TEST_DIR"
}
trap cleanup EXIT
trap 'exit 1' HUP INT TERM

docker build -t "$IMAGE" .
docker build --target migrate -t "$IMAGE-migrate" .
docker network create --internal "$NAME" >/dev/null
docker run -d --name "$NAME-db" --network "$NAME" --network-alias database \
  -e POSTGRES_USER=area_test -e POSTGRES_PASSWORD=area_test -e POSTGRES_DB=area_test \
  postgres:16-alpine >/dev/null
docker run -d --name "$NAME-mailpit" --network "$NAME" --network-alias mailpit \
  "$MAILPIT_IMAGE" >/dev/null

elapsed=0
until docker exec "$NAME-db" pg_isready -h 127.0.0.1 -U area_test -d area_test >/dev/null; do
  elapsed=$((elapsed + 1))
  if [ "$elapsed" -ge 30 ]; then
    echo "ÉCHEC : PostgreSQL 16 ne répond pas." >&2
    exit 1
  fi
  sleep 1
done
docker run --rm --name "$NAME-migrate" --network "$NAME" \
  -e DATABASE_URL="$DATABASE_URL" "$IMAGE-migrate"

# Le SMTP de test reste sur le réseau interne, sans identifiants ni ports publiés.
docker run --rm -i --name "$NAME-backend" --network "$NAME" --entrypoint node \
  -e NODE_ENV=test -e SMTP_HOST=mailpit -e SMTP_PORT=1025 \
  -e DATABASE_URL="$DATABASE_URL" \
  -e MAIL_FROM=sender@example.test -e WEB_ORIGIN=http://web.example.test \
  "$IMAGE" - <<'JS'
require("reflect-metadata");

const assert = require("node:assert/strict");
const { access } = require("node:fs/promises");
const { setTimeout: delay } = require("node:timers/promises");
const { NestFactory } = require("@nestjs/core");
const { eq, sql } = require("drizzle-orm");
const { accountConfirmationTokens, users } = require("./dist/db/schema");
const { AppModule } = require("./dist/src/app.module");
const { AuthModule } = require("./dist/src/auth/auth.module");
const { DatabaseService } = require("./dist/src/database/database.service");
const {
  AccountConfirmationEmailService,
} = require("./dist/src/auth/accountConfirmationEmail.service");

async function readMailpit(path) {
  const response = await fetch(`http://mailpit:8025/api/v1/${path}`, {
    signal: AbortSignal.timeout(1_000),
  });
  assert.ok(response.ok, "L’API Mailpit doit répondre avec succès.");
  return response.json();
}

async function waitForMailpit() {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    try {
      return await readMailpit("messages");
    } catch {
      await delay(1_000);
    }
  }
  throw new Error("Mailpit ne répond pas.");
}

function post(base, route, body) {
  return fetch(new URL(`/api/auth/${route}`, base), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  });
}

async function verifyRegistration(app) {
  const base = await app.getUrl();
  const recipient = "registered@example.test";
  const input = {
    email: "  Registered@EXAMPLE.TEST  ",
    username: "Registered",
    password: "Mot de passe fictif",
    locale: "en",
  };
  const registration = await post(base, "register", input);
  assert.equal(registration.status, 201);
  const user = await registration.json();
  assert.deepEqual(user, { id: user.id, email: recipient });
  assert.equal(typeof user.id, "string");
  assert.equal((await post(base, "register", input)).status, 409);
  assert.equal((await post(base, "register", { ...input, email: "invalid" })).status, 400);

  const { total, messages } = await readMailpit("messages");
  assert.equal(total, 2, "Un seul nouvel email doit suivre l'inscription.");
  const received = messages.find(({ To }) => To.some(({ Address }) => Address === recipient));
  assert.ok(received, "L'adresse normalisée doit recevoir le message.");
  const token = await readToken(received.ID);
  const confirmation = await post(base, "confirm", { token });
  assert.equal(confirmation.status, 204);
  assert.equal(await confirmation.text(), "");
  const replay = await post(base, "confirm", { token });
  assert.equal(replay.status, 400);
  assert.equal((await replay.json()).code, "TOKEN_INVALID");
  console.log("OK : inscription, email à l'adresse normalisée, confirmation HTTP et refus du rejeu.");
}

async function readToken(messageId) {
  const message = await readMailpit(`message/${messageId}`);
  const link = message.Text.split(/\r?\n/).find((line) => line.startsWith("http://"));
  assert.ok(link, "Le message doit contenir le lien de confirmation.");
  const confirmationUrl = new URL(link);
  assert.equal(confirmationUrl.origin, "http://web.example.test");
  assert.equal(confirmationUrl.pathname, "/confirm");
  assert.equal(confirmationUrl.search, "");
  const token = new URLSearchParams(confirmationUrl.hash.slice(1)).get("token");
  assert.ok(token, "Le lien doit contenir le jeton.");
  return token;
}

async function waitForMessage(recipient, previousMessageId) {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const inbox = await readMailpit("messages");
    const message = inbox.messages.find(({ ID, To }) =>
      ID !== previousMessageId && To.some(({ Address }) => Address === recipient),
    );
    if (message) {
      return { id: message.ID, total: inbox.total };
    }
    await delay(100);
  }
  throw new Error("Mailpit n’a pas reçu le message de confirmation attendu.");
}

async function verifyResend(app) {
  const base = await app.getUrl();
  const database = app.get(DatabaseService).db;
  const recipient = "resend@example.test";
  const registration = await post(base, "register", {
    email: recipient,
    username: "Resend",
    password: "Mot de passe fictif",
    locale: "en",
  });
  assert.equal(registration.status, 201);
  const { id } = await registration.json();
  const first = await waitForMessage(recipient);
  const oldToken = await readToken(first.id);

  await database.insert(users).values([
    { email: "oidc@example.test", username: "Oidc" },
    { email: "no-token@example.test", username: "NoToken", passwordHash: "hash-factice" },
  ]);
  for (const email of [
    recipient, "registered@example.test", "unknown@example.test",
    "oidc@example.test", " No-Token@EXAMPLE.TEST ",
  ]) {
    const response = await post(base, "confirm/resend", { email });
    assert.equal(response.status, 202);
    assert.equal(await response.text(), "");
  }
  // Ce message clôt la série FIFO : seules les demandes éligibles ont pu envoyer.
  const noToken = await waitForMessage("no-token@example.test");
  assert.equal(noToken.total, first.total + 1);
  assert.equal((await post(base, "confirm", { token: await readToken(noToken.id) })).status, 204);

  await database.update(accountConfirmationTokens)
    .set({ createdAt: sql`clock_timestamp() - interval '61 seconds'` })
    .where(eq(accountConfirmationTokens.userId, id));
  assert.equal((await post(base, "confirm/resend", { email: recipient })).status, 202);
  const renewed = await waitForMessage(recipient, first.id);
  assert.equal(renewed.total, noToken.total + 1);
  const invalid = await post(base, "confirm", { token: oldToken });
  assert.equal(invalid.status, 400);
  assert.equal((await invalid.json()).code, "TOKEN_INVALID");
  assert.equal((await post(base, "confirm", { token: await readToken(renewed.id) })).status, 204);
  console.log("OK : renvoi sélectif, délai, émission sans jeton et remplacement du lien.");
}

async function run() {
  assert.equal(process.versions.node.split(".")[0], "22");
  await access("/etc/alpine-release");
  console.log(`OK : image finale sous Node.js ${process.versions.node} Alpine.`);

  const inbox = await waitForMailpit();
  assert.equal(inbox.total, 0, "La boîte isolée doit être vide au départ.");

  const app = await NestFactory.create(AppModule, {
    abortOnError: false,
    logger: false,
  });
  try {
    await app.listen(0, "127.0.0.1");
    const recipient = "recipient@example.test";
    const service = app.select(AuthModule).get(AccountConfirmationEmailService);
    await service.send(recipient, "fictif+/?&=#");

    const { total, messages } = await readMailpit("messages");
    assert.equal(total, 1, "Mailpit doit recevoir exactement un message.");
    const message = await readMailpit(`message/${messages[0].ID}`);
    assert.deepEqual(message.To.map(({ Address }) => Address), [recipient]);
    assert.equal(message.Subject, "Confirm your AREA account");
    assert.ok(
      message.Text.split(/\r?\n/).includes(
        "http://web.example.test/confirm#token=fictif%2B%2F%3F%26%3D%23",
      ),
      "Le message doit contenir le lien de confirmation avec le jeton encodé.",
    );
    assert.ok(message.Text.includes("This link is valid for 24 hours."));
    console.log("OK : destinataire, sujet, lien encodé et validité de 24 heures.");
    await verifyRegistration(app);
    await verifyResend(app);
  } finally {
    await app.close();
  }
}

run().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
JS
