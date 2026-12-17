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
#   6. les données survivent à `docker compose down` (volume nommé).
# Prérequis : Docker (Compose v2), curl, et le port 8080 de l'hôte libre.
set -eu

cd "$(dirname "$0")/.."

# Projet distinct : les conteneurs et volumes de développement restent intacts.
PROJECT="area-stack-test"
SERVICES="db migrate server"
export DB_ADMIN_PASSWORD="test-admin-password"
export DB_SERVER_PASSWORD="test-server-password"
BASE_URL="http://127.0.0.1:8080"
REGISTER_BODY='{"email":"stack@example.test","username":"stack","password":"stack-test-password","locale":"fr"}'
TIMEOUT_SECONDS=120
# Le pool ferme seul ses connexions inactives après 10 s : un serveur qui ne
# les ferme pas à l'arrêt met ce temps à s'arrêter, ou est tué par Docker.
STOP_MAX_SECONDS=5
MIGRATION_COUNT=$(find project/backend/db/migrations -maxdepth 1 -name '*.sql' | wc -l | tr -d ' ')
RESPONSE_FILE=$(mktemp)

compose() {
  docker compose --project-name "$PROJECT" "$@"
}

fail() {
  echo "ÉCHEC : $1" >&2
  compose logs >&2 2>&1 || true
  exit 1
}

cleanup() {
  compose down --volumes --remove-orphans >/dev/null 2>&1 || true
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

cleanup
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
compose start
start_stack
if compose logs db | grep -q "not properly shut down"; then
  fail "PostgreSQL a dû récupérer après un arrêt non propre"
fi
applied=$(sql_as_admin "SELECT count(*) FROM drizzle.__drizzle_migrations")
[ "$applied" = "$MIGRATION_COUNT" ] || fail "migrate a rejoué des migrations : $applied entrée(s)"
echo "OK : au redémarrage, la base n'a rien à récupérer et aucune migration n'est rejouée"

# 6. Les données sont sur le volume nommé : le compte existe toujours.
compose down
start_stack
status=$(register)
[ "$status" = "409" ] || fail "compte perdu après docker compose down : HTTP $status"
echo "OK : les données survivent à docker compose down"

echo "Tous les tests de la persistance dans la stack sont passés."
