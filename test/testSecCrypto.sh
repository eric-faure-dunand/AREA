#!/usr/bin/env sh
set -eu

cd "$(dirname "$0")/.."

TEST_DIR=$(mktemp -d)
PROJECT="area-sec-crypto-$(basename "$TEST_DIR" | tr '[:upper:].' '[:lower:]-')"
OVERRIDE="$TEST_DIR/compose.yml"
TOKEN="jeton-factice-ya29-visible-dans-un-dump"
SERVICE_ID="google"
TIMEOUT_SECONDS=60

new_key() {
  node -e 'process.stdout.write(require("node:crypto").randomBytes(32).toString("base64url"))'
}

export DB_ADMIN_PASSWORD="test-admin-password"
export DB_SERVER_PASSWORD="test-server-password"
export SMTP_HOST="" WEB_ORIGIN=""
FIRST_KEY="k1:$(new_key)"
SECOND_KEY="k2:$(new_key)"
export TOKEN_ENCRYPTION_KEYS="$FIRST_KEY" TOKEN_ENCRYPTION_ACTIVE_KEY="k1"

cat >"$OVERRIDE" <<'YAML'
services:
  server:
    ports: !reset []
YAML

compose() {
  docker compose --env-file /dev/null --project-name "$PROJECT" \
    -f docker-compose.yml -f "$OVERRIDE" "$@"
}

cleanup() {
  compose down --volumes --remove-orphans --rmi local >/dev/null 2>&1 || true
  rm -rf "$TEST_DIR"
}
trap cleanup EXIT
trap 'exit 1' HUP INT TERM

fail() {
  echo "ÉCHEC : $1" >&2
  exit 1
}

keep_logs() {
  compose logs --no-color >>"$TEST_DIR/logs.txt" 2>&1
}

start_server() {
  compose up --detach "$@" server >"$TEST_DIR/up.log" 2>&1 \
    || { cat "$TEST_DIR/up.log" >&2; fail "la stack ne démarre pas"; }
  elapsed=0
  until compose exec -T server node -e \
    'fetch("http://127.0.0.1:3000/health").then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))' \
    >/dev/null 2>&1; do
    elapsed=$((elapsed + 1))
    [ "$elapsed" -lt "$TIMEOUT_SECONDS" ] || fail "le serveur ne répond pas"
    sleep 1
  done
}

sql() {
  compose exec -T db psql --username=postgres --dbname=area \
    --set=ON_ERROR_STOP=1 --tuples-only --no-align --quiet --command="$1"
}

dump() {
  compose exec -T db pg_dump --username=postgres --dbname=area \
    --data-only --column-inserts --table=service_connections |
    grep '^INSERT INTO'
}

connections() {
  compose exec -T server node - "$1" "$USER_ID" "$SERVICE_ID" "$TOKEN" <<'JS'
require("reflect-metadata");
const { ConfigService } = require("@nestjs/config");
const { CredentialEncryptionService } = require("./dist/src/credentialEncryption/credentialEncryption.service");
const { DatabaseService } = require("./dist/src/database/database.service");
const { ServiceConnectionsService } = require("./dist/src/serviceConnections/serviceConnections.service");

const [, , action, userId, serviceId, token] = process.argv;
const config = new ConfigService();
const database = new DatabaseService(config);
const service = new ServiceConnectionsService(database, new CredentialEncryptionService(config));

const actions = {
  write: () => service.replace({ userId, serviceId, credentials: { accessToken: token }, scopes: [], status: "connected" }).then(() => "written"),
  read: () => service.find(userId, serviceId).then((found) => (found?.credentials.accessToken === token ? "readable" : "different")),
};

actions[action]()
  .catch((error) => error.name)
  .then((result) => console.log(result))
  .finally(() => database.onApplicationShutdown());
JS
}

expect() {
  [ "$2" = "$3" ] || fail "$1 : « $2 » au lieu de « $3 »"
}

echo "Construction et lancement de la base et du serveur..."
start_server --build
USER_ID=$(sql "INSERT INTO users (username, email) VALUES ('sec-crypto', 'sec-crypto@example.test') RETURNING id")

echo
echo "1. AVANT : le jeton enregistré sans chiffrement est lisible dans le dump."
sql "INSERT INTO service_connections (user_id, service_id, access_token_encrypted, scopes, status) VALUES ('$USER_ID', '$SERVICE_ID', '$TOKEN', '{}', 'connected')"
dump | tee "$TEST_DIR/before.sql"
grep -Fq "$TOKEN" "$TEST_DIR/before.sql" || fail "le jeton devrait être lisible"

echo
echo "2. APRÈS : le même jeton, enregistré par le serveur, est chiffré."
expect "écriture" "$(connections write)" "written"
dump | tee "$TEST_DIR/after.sql"
grep -Fq "$TOKEN" "$TEST_DIR/after.sql" && fail "le jeton est lisible dans le dump"
grep -Fq "'v1:k1:" "$TEST_DIR/after.sql" || fail "aucun chiffré dans le dump"
expect "lecture par le serveur" "$(connections read)" "readable"
echo "OK : jeton absent du dump, relu par le serveur"

echo
echo "3. ALTÉRATION : un octet du chiffré est modifié en base."
stored=$(sql "SELECT access_token_encrypted FROM service_connections")
tampered=$(node -e '
const parts = process.argv[1].split(":");
const bytes = Buffer.from(parts[3], "base64url");
bytes[0] ^= 1;
parts[3] = bytes.toString("base64url");
process.stdout.write(parts.join(":"));' "$stored")
sql "UPDATE service_connections SET access_token_encrypted = '$tampered'"
expect "lecture du jeton altéré" "$(connections read)" "CredentialDecryptionError"
expect "statut" "$(sql "SELECT status FROM service_connections")" "reconnect_required"
echo "OK : jeton refusé, connexion à renouveler"

echo
echo "4. ROTATION : nouvelle clé k2, rechiffrement, puis retrait de k1."
expect "écriture" "$(connections write)" "written"
export TOKEN_ENCRYPTION_KEYS="$SECOND_KEY,$FIRST_KEY" TOKEN_ENCRYPTION_ACTIVE_KEY="k2"
keep_logs
start_server
compose run --rm --no-deps -T -e NO_COLOR=1 server \
  npm run --silent credentials:rotate 2>/dev/null |
  grep -F "[RotateCredentials]" | tee "$TEST_DIR/rotation.log"
grep -Fq "reencrypted: 1, up to date: 0, unreadable: 0" "$TEST_DIR/rotation.log" \
  || fail "rechiffrement inattendu"
dump | tee "$TEST_DIR/rotated.sql"
grep -Fq "'v1:k2:" "$TEST_DIR/rotated.sql" || fail "le chiffré n'utilise pas k2"
export TOKEN_ENCRYPTION_KEYS="$SECOND_KEY"
keep_logs
start_server
expect "lecture sans l'ancienne clé" "$(connections read)" "readable"
echo "OK : jeton relu avec k2 seule"

echo
keep_logs
grep -Fq "Server listening" "$TEST_DIR/logs.txt" \
  && grep -Fq "database system is ready" "$TEST_DIR/logs.txt" \
  || fail "les journaux de la stack sont incomplets"
for secret in "$TOKEN" "v1:k1:" "v1:k2:" "${FIRST_KEY#k1:}" "${SECOND_KEY#k2:}"; do
  grep -Fq "$secret" "$TEST_DIR/logs.txt" && fail "un secret apparaît dans les journaux"
done
echo "OK : aucun jeton, chiffré ou clé dans les journaux de la stack"
