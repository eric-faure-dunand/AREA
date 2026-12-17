#!/usr/bin/env sh
# Test fonctionnel du conteneur de la persistance (PostgreSQL).
# Construit l'image depuis project/database, lance le conteneur sur un volume
# neuf, puis vérifie :
#   1. sans DB_SERVER_PASSWORD, l'initialisation échoue au lieu de créer un
#      rôle sans mot de passe ;
#   2. la base devient « healthy » et est en UTF-8 ;
#   3. PostgreSQL ne tourne pas sous root ;
#   4. le rôle du serveur se connecte depuis un autre conteneur avec son mot
#      de passe, et pas avec un mauvais ;
#   5. ce rôle lit et écrit les tables créées par les migrations, mais n'en
#      crée ni n'en supprime aucune ;
#   6. `docker stop` arrête PostgreSQL proprement (code 0, sans SIGKILL) ;
#   7. un nouveau conteneur sur le même volume relit les données, sans
#      récupération après incident.
# Prérequis : Docker. Les mots de passe sont des valeurs de test.
set -eu

cd "$(dirname "$0")/.."

IMAGE="area-database:test"
CONTAINER="area-database-test"
NETWORK="area-database-test-net"
VOLUME="area-database-test-data"
ADMIN_PASSWORD="test-admin-password"
SERVER_PASSWORD="test-server-password"
DATABASE="area"
SERVER_ROLE="area_server"
STARTUP_TIMEOUT_SECONDS=60
STOP_TIMEOUT_SECONDS=30

fail() {
  echo "ÉCHEC : $1" >&2
  docker logs "$CONTAINER" >&2 2>&1 || true
  exit 1
}

remove_container() {
  docker rm -f "$CONTAINER" >/dev/null 2>&1 || true
}

cleanup() {
  remove_container
  docker volume rm -f "$VOLUME" >/dev/null 2>&1 || true
  docker network rm "$NETWORK" >/dev/null 2>&1 || true
}
trap cleanup EXIT

# Lance le conteneur sur le volume de test ; $1 : mot de passe du serveur.
start_container() {
  docker run -d --name "$CONTAINER" --network "$NETWORK" \
    -v "$VOLUME:/var/lib/postgresql/data" \
    -e POSTGRES_PASSWORD="$ADMIN_PASSWORD" \
    -e DB_SERVER_PASSWORD="$1" "$IMAGE" >/dev/null
}

wait_until_healthy() {
  elapsed=0
  until [ "$(docker inspect -f '{{.State.Health.Status}}' "$CONTAINER")" = "healthy" ]; do
    elapsed=$((elapsed + 1))
    if [ "$elapsed" -ge "$STARTUP_TIMEOUT_SECONDS" ]; then
      fail "la base n'est pas prête après $STARTUP_TIMEOUT_SECONDS s"
    fi
    sleep 1
  done
}

wait_until_exited() {
  elapsed=0
  while [ "$(docker inspect -f '{{.State.Running}}' "$CONTAINER")" = "true" ]; do
    elapsed=$((elapsed + 1))
    if [ "$elapsed" -ge "$STARTUP_TIMEOUT_SECONDS" ]; then
      fail "le conteneur tourne toujours après $STARTUP_TIMEOUT_SECONDS s"
    fi
    sleep 1
  done
}

# Superutilisateur, par le socket local du conteneur (comme une migration).
sql_as_admin() {
  docker exec "$CONTAINER" psql --username=postgres --dbname="$DATABASE" \
    --set=ON_ERROR_STOP=1 --tuples-only --no-align --quiet --command="$1"
}

# Rôle du serveur, depuis un autre conteneur du réseau, comme le serveur. Dans
# le conteneur de la base, l'image officielle fait confiance au socket local
# et à 127.0.0.1 : le mot de passe n'y serait pas vérifié.
# $1 : mot de passe, $2 : requête.
sql_as_server() {
  docker run --rm --network "$NETWORK" -e PGPASSWORD="$1" "$IMAGE" \
    psql --host="$CONTAINER" --username="$SERVER_ROLE" --dbname="$DATABASE" \
    --set=ON_ERROR_STOP=1 --tuples-only --no-align --quiet --command="$2" 2>&1
}

echo "Construction de l'image $IMAGE..."
docker build -t "$IMAGE" .
cleanup
docker network create "$NETWORK" >/dev/null

# 1. Sans mot de passe pour le serveur, le premier lancement échoue.
start_container ""
wait_until_exited
exit_code=$(docker inspect -f '{{.State.ExitCode}}' "$CONTAINER")
[ "$exit_code" != "0" ] || fail "la base démarre sans DB_SERVER_PASSWORD"
docker logs "$CONTAINER" 2>&1 | grep -q "DB_SERVER_PASSWORD est requis" \
  || fail "l'erreur ne nomme pas DB_SERVER_PASSWORD"
echo "OK : sans DB_SERVER_PASSWORD, l'initialisation échoue (code $exit_code)"
remove_container
docker volume rm "$VOLUME" >/dev/null

# 2. La base démarre et est en UTF-8.
echo "Lancement du conteneur sur le volume $VOLUME..."
start_container "$SERVER_PASSWORD"
wait_until_healthy
encoding=$(sql_as_admin "SHOW server_encoding")
[ "$encoding" = "UTF8" ] || fail "encodage $encoding au lieu de UTF8"
echo "OK : la base $DATABASE est prête, en UTF-8"

# 3. PostgreSQL (PID 1 une fois l'entrypoint terminé) ne tourne pas sous root.
uid=$(docker exec "$CONTAINER" awk '/^Uid:/ { print $2 }' /proc/1/status)
[ "$uid" != "0" ] || fail "PostgreSQL tourne sous root"
echo "OK : PostgreSQL tourne sous l'utilisateur $uid (non-root)"

# 4. Authentification du rôle du serveur.
role=$(sql_as_server "$SERVER_PASSWORD" "SELECT current_user") \
  || fail "le rôle $SERVER_ROLE ne se connecte pas : $role"
[ "$role" = "$SERVER_ROLE" ] || fail "connecté en tant que $role"
if sql_as_server "wrong-password" "SELECT 1" >/dev/null; then
  fail "connexion acceptée avec un mauvais mot de passe"
fi
echo "OK : $SERVER_ROLE se connecte avec son mot de passe, pas avec un autre"

# 5. Moindre privilège : données oui, schéma non.
sql_as_admin "CREATE TABLE privilege_checks (id integer PRIMARY KEY)"
sql_as_server "$SERVER_PASSWORD" "INSERT INTO privilege_checks VALUES (1)" >/dev/null \
  || fail "$SERVER_ROLE ne peut pas écrire dans une table créée par migration"
if sql_as_server "$SERVER_PASSWORD" "CREATE TABLE intruders (id integer)" >/dev/null; then
  fail "$SERVER_ROLE peut créer une table"
fi
if sql_as_server "$SERVER_PASSWORD" "DROP TABLE privilege_checks" >/dev/null; then
  fail "$SERVER_ROLE peut supprimer une table"
fi
echo "OK : $SERVER_ROLE lit et écrit les données, sans créer ni supprimer de table"

# 6. Arrêt propre : sans arrêt « fast », Docker tue PostgreSQL après le délai
#    et le code de sortie vaut 137.
docker stop -t "$STOP_TIMEOUT_SECONDS" "$CONTAINER" >/dev/null
exit_code=$(docker inspect -f '{{.State.ExitCode}}' "$CONTAINER")
[ "$exit_code" = "0" ] || fail "arrêt non propre, code de sortie $exit_code"
docker logs "$CONTAINER" 2>&1 | grep -q "database system is shut down" \
  || fail "PostgreSQL n'a pas terminé son arrêt"
echo "OK : docker stop arrête PostgreSQL proprement (code 0)"

# 7. Les données sont sur le volume, pas dans le conteneur.
remove_container
start_container "$SERVER_PASSWORD"
wait_until_healthy
if docker logs "$CONTAINER" 2>&1 | grep -q "not properly shut down"; then
  fail "PostgreSQL a dû récupérer après un arrêt non propre"
fi
count=$(sql_as_server "$SERVER_PASSWORD" "SELECT count(*) FROM privilege_checks") \
  || fail "lecture impossible après redémarrage : $count"
[ "$count" = "1" ] || fail "$count ligne(s) relue(s) au lieu de 1"
echo "OK : un nouveau conteneur relit les données du volume"

echo "Tous les tests du conteneur de la persistance sont passés."
