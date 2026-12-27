#!/usr/bin/env sh
# Vérifie le cycle des sessions sur les images de production et une base Compose isolée.
set -eu

cd "$(dirname "$0")/.."

TEST_DIR=$(mktemp -d)
export LOGIN_STACK_PROJECT="area-login-$(basename "$TEST_DIR" | tr '[:upper:].' '[:lower:]-')"
export LOGIN_STACK_OVERRIDE="$TEST_DIR/compose.yml"
export LOGIN_STACK_TLS_PORT="${LOGIN_STACK_TLS_PORT:-18443}"
export LOGIN_TEST_PASSWORD="  Mot de passe local fictif É  "
export WEB_ORIGIN="https://127.0.0.1:$LOGIN_STACK_TLS_PORT"
export DB_ADMIN_PASSWORD="login-test-admin" DB_SERVER_PASSWORD="login-test-server"
export SMTP_HOST="" SMTP_PORT="" SMTP_SECURE=false SMTP_REQUIRE_TLS=false
export SMTP_USER="" SMTP_PASSWORD="" MAIL_FROM=""
# La liste des services doit rester consultable sans clé de chiffrement.
export TOKEN_ENCRYPTION_KEYS="" TOKEN_ENCRYPTION_ACTIVE_KEY=""
SESSION_SIGNING_KEY=$(node -e 'process.stdout.write(require("node:crypto").randomBytes(32).toString("base64url"))')
export SESSION_SIGNING_KEY

cat >"$LOGIN_STACK_OVERRIDE" <<'YAML'
services:
  server:
    ports: !override
      - "127.0.0.1::3000"
  client_web:
    ports: !override
      - "127.0.0.1::8080"
YAML

compose() {
  docker compose --env-file /dev/null --project-name "$LOGIN_STACK_PROJECT" \
    -f docker-compose.yml -f "$LOGIN_STACK_OVERRIDE" "$@"
}

cleanup() {
  compose down --volumes --remove-orphans --rmi local >/dev/null 2>&1 || true
  rm -rf "$TEST_DIR"
}
trap cleanup EXIT
trap 'exit 1' HUP INT TERM

node -e 'require("./project/web/node_modules/@playwright/test")'
openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj /CN=127.0.0.1 \
  -addext subjectAltName=IP:127.0.0.1 -keyout "$TEST_DIR/key.pem" \
  -out "$TEST_DIR/cert.pem" >/dev/null 2>&1
compose up --build -d server
# Le web utilise le vrai backend. Le build APK est indépendant du login.
compose up --build -d --no-deps client_web
LOGIN_STACK_BACKEND="http://$(compose port server 3000)"
LOGIN_STACK_WEB="http://$(compose port client_web 8080)"
export LOGIN_STACK_BACKEND LOGIN_STACK_WEB

for url in "$LOGIN_STACK_BACKEND/health" "$LOGIN_STACK_WEB/login"; do
  elapsed=0
  until curl --max-time 2 -fsS "$url" >/dev/null 2>&1; do
    elapsed=$((elapsed + 1))
    if [ "$elapsed" -ge 60 ]; then
      echo "ÉCHEC : la stack de login ne répond pas." >&2
      exit 1
    fi
    sleep 1
  done
done

node test/loginStack.cjs "$TEST_DIR"
