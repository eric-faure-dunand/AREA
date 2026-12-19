#!/usr/bin/env sh
# Vérifie l'envoi de l'email de confirmation depuis l'image finale du backend.
set -eu

cd "$(dirname "$0")/.."

TEST_DIR=$(mktemp -d)
NAME="area-confirmation-${TEST_DIR##*.}"
IMAGE="area-backend:$NAME"
# Même version que le service mailpit de docker-compose.yml.
MAILPIT_IMAGE="axllent/mailpit:v1.35.1"

cleanup() {
  docker rm -fv "$NAME-backend" "$NAME-mailpit" >/dev/null 2>&1 || true
  docker network rm "$NAME" >/dev/null 2>&1 || true
  docker image rm "$IMAGE" >/dev/null 2>&1 || true
  rmdir "$TEST_DIR"
}
trap cleanup EXIT
trap 'exit 1' HUP INT TERM

docker build -t "$IMAGE" .
docker network create --internal "$NAME" >/dev/null
docker run -d --name "$NAME-mailpit" --network "$NAME" --network-alias mailpit \
  "$MAILPIT_IMAGE" >/dev/null

# Le SMTP de test reste sur le réseau interne, sans identifiants ni ports publiés.
docker run --rm -i --name "$NAME-backend" --network "$NAME" --entrypoint node \
  -e NODE_ENV=test -e SMTP_HOST=mailpit -e SMTP_PORT=1025 \
  -e MAIL_FROM=sender@example.test -e WEB_ORIGIN=http://web.example.test \
  "$IMAGE" - <<'JS'
require("reflect-metadata");

const assert = require("node:assert/strict");
const { access } = require("node:fs/promises");
const { setTimeout: delay } = require("node:timers/promises");
const { Module } = require("@nestjs/common");
const { ConfigModule } = require("@nestjs/config");
const { NestFactory } = require("@nestjs/core");
const { AuthModule } = require("./dist/src/auth/auth.module");
const {
  AccountConfirmationEmailService,
} = require("./dist/src/auth/accountConfirmationEmail.service");

class TestModule {}
Module({
  imports: [ConfigModule.forRoot({ ignoreEnvFile: true }), AuthModule],
})(TestModule);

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

async function run() {
  assert.equal(process.versions.node.split(".")[0], "22");
  await access("/etc/alpine-release");
  console.log(`OK : image finale sous Node.js ${process.versions.node} Alpine.`);

  const inbox = await waitForMailpit();
  assert.equal(inbox.total, 0, "La boîte isolée doit être vide au départ.");

  const app = await NestFactory.createApplicationContext(TestModule, {
    abortOnError: false,
    logger: false,
  });
  try {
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
        "http://web.example.test/confirm?token=fictif%2B%2F%3F%26%3D%23",
      ),
      "Le message doit contenir le lien de confirmation avec le jeton encodé.",
    );
    assert.ok(message.Text.includes("This link is valid for 24 hours."));
    console.log("OK : destinataire, sujet, lien encodé et validité de 24 heures.");
  } finally {
    await app.close();
  }
}

run().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
JS
