#!/usr/bin/env sh
# Test fonctionnel du conteneur du serveur.
# Construit l'image depuis project/backend, lance le conteneur, puis vérifie :
#   1. GET /health répond {"status":"ok"} ;
#   2. le processus ne tourne pas sous root ;
#   3. `docker stop` arrête le serveur proprement (code de sortie 0, sans
#      attendre le SIGKILL de Docker).
# Prérequis : Docker et curl. Variable facultative : HOST_PORT (3000 par défaut).
set -eu

cd "$(dirname "$0")/.."

IMAGE="area-backend:test"
CONTAINER="area-backend-test"
HOST_PORT="${HOST_PORT:-3000}"
CONTAINER_PORT=3000
STARTUP_TIMEOUT_SECONDS=30
STOP_TIMEOUT_SECONDS=10
EXPECTED_BODY='{"status":"ok"}'

fail() {
  echo "ÉCHEC : $1" >&2
  docker logs "$CONTAINER" >&2 2>&1 || true
  exit 1
}

cleanup() {
  docker rm -f "$CONTAINER" >/dev/null 2>&1 || true
}
trap cleanup EXIT

echo "Construction de l'image $IMAGE..."
docker build -t "$IMAGE" .

cleanup
echo "Lancement du conteneur sur 127.0.0.1:$HOST_PORT..."
docker run -d --name "$CONTAINER" \
  -p "127.0.0.1:$HOST_PORT:$CONTAINER_PORT" "$IMAGE" >/dev/null

# 1. Le serveur répond sur /health.
elapsed=0
until body=$(curl -fsS "http://127.0.0.1:$HOST_PORT/health" 2>/dev/null); do
  elapsed=$((elapsed + 1))
  if [ "$elapsed" -ge "$STARTUP_TIMEOUT_SECONDS" ]; then
    fail "le serveur ne répond pas après $STARTUP_TIMEOUT_SECONDS s"
  fi
  sleep 1
done
[ "$body" = "$EXPECTED_BODY" ] || fail "réponse inattendue de /health : $body"
echo "OK : GET /health renvoie $body"

# 2. Le processus ne tourne pas sous root.
uid=$(docker exec "$CONTAINER" id -u)
[ "$uid" != "0" ] || fail "le serveur tourne sous root"
echo "OK : le serveur tourne sous l'utilisateur $uid (non-root)"

# 3. Arrêt propre : sans gestion de SIGTERM, Docker tue le processus après
#    le délai et le code de sortie vaut 137.
docker stop -t "$STOP_TIMEOUT_SECONDS" "$CONTAINER" >/dev/null
exit_code=$(docker inspect -f '{{.State.ExitCode}}' "$CONTAINER")
[ "$exit_code" = "0" ] || fail "arrêt non propre, code de sortie $exit_code"
echo "OK : docker stop arrête le serveur proprement (code 0)"

echo "Tous les tests du conteneur sont passés."
