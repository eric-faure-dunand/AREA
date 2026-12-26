#!/usr/bin/env sh
# Test fonctionnel de la persistance dans la stack (docker-compose.yml).
# Lance db, migrate et server dans un projet Compose à part, avec ses propres
# volumes et mots de passe de test, puis vérifie :
#   1. la base ne publie aucun port et n'est reliée qu'au réseau interne ;
#   2. migrate applique toutes les migrations Drizzle, puis s'arrête (code 0) ;
#   3. le serveur écrit en base par son API (inscription), avec le rôle
#      area_server, et la base refuse un doublon ;
#   4. `docker compose stop` arrête le serveur, qui ferme ses connexions, puis
#      la base, proprement et vite ;
#   5. au redémarrage, PostgreSQL n'a rien à récupérer et migrate ne rejoue
#      aucune migration ;
#   6. les données survivent à `docker compose down` (volume nommé) ;
#   7. les credentials sont chiffrés et relus, les erreurs de contraintes
#      restent visibles sans credentials, y compris sur le même volume recréé.
# Prérequis : Docker (Compose v2), Node.js, curl et le port 8080 de l'hôte libre.
set -eu

cd "$(dirname "$0")/.."

# Projet distinct : les conteneurs et volumes de développement restent intacts.
SERVICES="db migrate server"
export DB_ADMIN_PASSWORD="test-admin-password"
export DB_SERVER_PASSWORD="test-server-password"
# Une clé par exécution, conservée pendant la recréation des conteneurs.
export TOKEN_ENCRYPTION_ACTIVE_KEY="stack-test"
TOKEN_ENCRYPTION_KEYS="$TOKEN_ENCRYPTION_ACTIVE_KEY:$(node -e 'process.stdout.write(require("node:crypto").randomBytes(32).toString("base64url"))')"
export TOKEN_ENCRYPTION_KEYS
# Aucun relais externe ne doit être utilisé durant l'inscription de test.
export SMTP_HOST="" WEB_ORIGIN=""
BASE_URL="http://127.0.0.1:8080"
REGISTER_BODY='{"email":"stack@example.test","username":"stack","password":"stack-test-password","locale":"fr"}'
TIMEOUT_SECONDS=120
# Le pool ferme seul ses connexions inactives après 10 s : un serveur qui ne
# les ferme pas à l'arrêt met ce temps à s'arrêter, ou est tué par Docker.
STOP_MAX_SECONDS=5
MIGRATION_COUNT=$(find project/backend/db/migrations -maxdepth 1 -name '*.sql' | wc -l | tr -d ' ')
RESPONSE_FILE=$(mktemp)
PROJECT="area-stack-test-$(basename "$RESPONSE_FILE" | tr '[:upper:].' '[:lower:]-')"

compose() {
  docker compose --env-file /dev/null --project-name "$PROJECT" -f docker-compose.yml "$@"
}

fail() {
  echo "ÉCHEC : $1" >&2
  compose logs >&2 2>&1 || true
  exit 1
}

cleanup() {
  compose down --volumes --remove-orphans --rmi local >/dev/null 2>&1 || true
  rm -f "$RESPONSE_FILE"
}
trap cleanup EXIT

container_of() {
  compose ps --all --quiet "$1"
}

exit_code_of() {
  docker inspect -f '{{.State.ExitCode}}' "$(container_of "$1")"
}

# Lance les services et attend que le serveur réponde (migrate terminé).
start_stack() {
  compose up --detach "$@" $SERVICES
  elapsed=0
  until curl -fsS "$BASE_URL/health" >/dev/null 2>&1; do
    elapsed=$((elapsed + 1))
    if [ "$elapsed" -ge "$TIMEOUT_SECONDS" ]; then
      fail "le serveur ne répond pas après $TIMEOUT_SECONDS s"
    fi
    sleep 1
  done
}

# Inscrit le compte de test ; affiche le code HTTP, la réponse va dans
# RESPONSE_FILE.
register() {
  curl -sS -o "$RESPONSE_FILE" -w '%{http_code}' \
    -H 'Content-Type: application/json' -d "$REGISTER_BODY" \
    "$BASE_URL/api/auth/register"
}

# Superutilisateur, par le socket local du conteneur de la base.
sql_as_admin() {
  compose exec -T db psql --username=postgres --dbname=area \
    --set=ON_ERROR_STOP=1 --tuples-only --no-align --quiet --command="$1"
}

# Écrit depuis le conteneur du serveur avec son compte applicatif et Drizzle.
check_credential_logs() {
  phase="$1"
  marker="credential-sec2-factice-$phase"
  app_output=$(compose exec -T server node - "$phase" "$marker" 2>&1 <<'JS'
require("reflect-metadata");
const assert = require("node:assert/strict");
const { ConfigService } = require("@nestjs/config");
const { eq, sql } = require("drizzle-orm");
const { serviceConnections, users } = require("./dist/db/schema");
const { CredentialEncryptionService } = require("./dist/src/credentialEncryption/credentialEncryption.service");
const { DatabaseService } = require("./dist/src/database/database.service");
const { ServiceConnectionsService } = require("./dist/src/serviceConnections/serviceConnections.service");

const [, , phase, marker] = process.argv;
const config = new ConfigService();
const database = new DatabaseService(config);

async function checkConnections() {
  try {
    const db = database.db;
    const { rows: [identity] } = await db.execute(sql`
      SELECT current_user AS role, rolsuper,
        has_parameter_privilege(current_user, 'log_error_verbosity', 'SET') AS can_change_logging
      FROM pg_roles WHERE rolname = current_user
    `);
    assert.deepEqual(identity, { role: "area_server", rolsuper: false, can_change_logging: false });
    const [user] = await db.select({ id: users.id }).from(users)
      .where(eq(users.email, "stack@example.test"));
    const service = new ServiceConnectionsService(database, new CredentialEncryptionService(config));
    if (phase === "volume-existant") {
      const previous = await service.find(user.id, "sec2-volume-neuf");
      assert.equal(previous?.credentials.accessToken, "credential-sec2-factice-volume-neuf-succes");
    }
    const input = {
      userId: user.id, serviceId: `sec2-${phase}`,
      credentials: { accessToken: `${marker}-succes` },
      scopes: [], status: "connected",
    };
    const { id } = await service.replace(input);
    const [stored] = await db.select().from(serviceConnections).where(eq(serviceConnections.id, id));
    assert.ok(stored.accessTokenEncrypted.startsWith(`v1:${config.get("TOKEN_ENCRYPTION_ACTIVE_KEY")}:`));
    assert.equal(JSON.stringify(stored).includes(marker), false);
    const expected = {
      status: "connected",
      credentials: { ...input.credentials, refreshToken: null, webhookUrl: null },
    };
    assert.deepEqual(await service.find(user.id, input.serviceId), expected);

    await assert.rejects(service.replace({
      ...input, status: "statut-factice-invalide",
      credentials: { accessToken: `${marker}-refus` },
    }), (error) => {
      assert.deepEqual(error.getResponse(), { code: "INTERNAL_ERROR", message: "Internal error" });
      assert.equal(error.cause, undefined);
      return true;
    });

    // C8 chiffre avant l'écriture. Une ligne volontairement invalide permet
    // encore de tester la fuite du paramètre brut dans le détail PostgreSQL.
    await assert.rejects(db.update(serviceConnections)
      .set({ status: "statut-factice-invalide", accessTokenEncrypted: `${marker}-sql` })
      .where(eq(serviceConnections.id, id)), (error) => {
      assert.equal(error.cause?.code, "23514");
      assert.equal(error.cause?.constraint, "ck_service_connections_status");
      return true;
    });
    const [preserved] = await db.select().from(serviceConnections).where(eq(serviceConnections.id, id));
    assert.deepEqual(preserved, stored);
    assert.deepEqual(await service.find(user.id, input.serviceId), expected);
  } finally {
    await database.onApplicationShutdown();
  }
}

checkConnections().catch(() => {
  console.error("La vérification de persistance SEC-2 a échoué.");
  process.exitCode = 1;
});
JS
  ) || fail "écriture ou erreur applicative inattendue pendant le contrôle SEC-2 ($phase)"
  server_logs=$(compose logs server 2>&1) \
    || fail "impossible de récupérer le journal du serveur ($phase)"
  db_logs=$(compose logs db 2>&1) \
    || fail "impossible de récupérer le journal PostgreSQL ($phase)"
  for output in "$app_output" "$server_logs" "$db_logs"; do
    case "$output" in
      *"$marker"*|*"v1:$TOKEN_ENCRYPTION_ACTIVE_KEY:"*|*"${TOKEN_ENCRYPTION_KEYS#*:}"*)
        echo "ÉCHEC : un credential ou une clé apparaît dans les journaux ($phase)" >&2
        exit 1
        ;;
    esac
  done
  printf '%s\n' "$db_logs" | grep -Eq 'ERROR:.*ck_service_connections_status' \
    || fail "le diagnostic de contrainte PostgreSQL a disparu ($phase)"
  settings=$(sql_as_admin "SELECT current_setting('log_error_verbosity'), current_setting('log_parameter_max_length'), current_setting('log_parameter_max_length_on_error'), current_setting('log_statement'), current_setting('log_min_error_statement')")
  [ "$settings" = "terse|0|0|none|panic" ] || fail "réglages PostgreSQL inattendus ($phase)"
  echo "OK : chiffrement, relecture avec area_server et erreur de contrainte sans credential ($phase)"
}

echo "Construction et lancement de : $SERVICES..."
start_stack --build

# 1. La base n'est pas exposée.
db=$(container_of db)
[ -z "$(docker port "$db")" ] || fail "la base publie un port : $(docker port "$db")"
is_internal=$(docker network inspect -f '{{.Internal}}' "${PROJECT}_database")
[ "$is_internal" = "true" ] || fail "le réseau de la base n'est pas interne"
echo "OK : la base ne publie aucun port, son réseau est interne"

# 2. Les migrations sont appliquées.
[ "$(exit_code_of migrate)" = "0" ] || fail "migrate s'est arrêté avec le code $(exit_code_of migrate)"
applied=$(sql_as_admin "SELECT count(*) FROM drizzle.__drizzle_migrations")
[ "$applied" = "$MIGRATION_COUNT" ] \
  || fail "$applied migration(s) appliquée(s) sur $MIGRATION_COUNT"
echo "OK : migrate applique les $MIGRATION_COUNT migrations, puis s'arrête (code 0)"

# 3. Le serveur écrit en base, avec son rôle à moindre privilège. Le pool garde
#    la connexion ouverte quelques secondes : elle est visible dans la base.
status=$(register)
[ "$status" = "201" ] || fail "inscription : HTTP $status, $(cat "$RESPONSE_FILE")"
grep -q '"email":"stack@example.test"' "$RESPONSE_FILE" \
  || fail "réponse inattendue à l'inscription : $(cat "$RESPONSE_FILE")"
role=$(sql_as_admin "SELECT DISTINCT usename FROM pg_stat_activity WHERE datname = 'area' AND backend_type = 'client backend' AND pid <> pg_backend_pid()")
[ "$role" = "area_server" ] || fail "le serveur est connecté en tant que « $role »"
status=$(register)
[ "$status" = "409" ] && grep -q '"EMAIL_TAKEN"' "$RESPONSE_FILE" \
  || fail "doublon : HTTP $status, $(cat "$RESPONSE_FILE")"
echo "OK : le serveur inscrit un compte en base avec area_server, et la base refuse le doublon"
check_credential_logs "volume-neuf"

# 4. Arrêt propre, connexion du serveur encore ouverte. Si la base s'arrêtait
#    la première, PostgreSQL couperait cette connexion et le journaliserait.
stop_started_at=$(date +%s)
compose stop
stop_seconds=$(($(date +%s) - stop_started_at))
[ "$stop_seconds" -lt "$STOP_MAX_SECONDS" ] \
  || fail "arrêt en $stop_seconds s : le serveur n'a pas fermé ses connexions"
for service in server db; do
  exit_code=$(exit_code_of "$service")
  [ "$exit_code" = "0" ] || fail "$service : arrêt non propre, code de sortie $exit_code"
done
compose logs db | grep -q "database system is shut down" \
  || fail "PostgreSQL n'a pas terminé son arrêt"
if compose logs db | grep -q "terminating connection due to administrator command"; then
  fail "la base s'est arrêtée avant que le serveur ferme ses connexions"
fi
echo "OK : docker compose stop arrête le serveur puis la base en $stop_seconds s (codes 0)"

# 5. Redémarrage après un arrêt propre.
start_stack
if compose logs db | grep -q "not properly shut down"; then
  fail "PostgreSQL a dû récupérer après un arrêt non propre"
fi
applied=$(sql_as_admin "SELECT count(*) FROM drizzle.__drizzle_migrations")
[ "$applied" = "$MIGRATION_COUNT" ] || fail "migrate a rejoué des migrations : $applied entrée(s)"
echo "OK : au redémarrage, la base n'a rien à récupérer et aucune migration n'est rejouée"

# 6. Un réglage historique dans le volume ne doit pas prendre le pas sur l'image.
sql_as_admin "ALTER SYSTEM SET log_error_verbosity = 'default'"
compose down
start_stack
status=$(register)
[ "$status" = "409" ] || fail "compte perdu après docker compose down : HTTP $status"
echo "OK : les données survivent à docker compose down"
check_credential_logs "volume-existant"
[ "$(sql_as_admin "SELECT count(*) FROM service_connections WHERE service_id = 'sec2-volume-neuf'")" = "1" ] \
  || fail "la connexion créée avant la recréation du conteneur a disparu"

echo "Tous les tests de la persistance dans la stack sont passés."
