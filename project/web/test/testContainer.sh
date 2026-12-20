#!/usr/bin/env sh
set -eu

cd "$(dirname "$0")/.."

IMAGE="area-web:test"
NETWORK="area-web-test"
CONTAINER="area-web-test"
API_CONTAINER="area-web-test-api"
API_ALIAS="api"
API_PORT=4010
API_ROOT="$(mktemp -d)"
APK_ROOT="$(mktemp -d)"
APK_CONTENT="area-test-apk"
USER_JSON='{"id":"1","email":"ada@example.com","username":"ada","identities":[]}'
ABOUT_JSON='{"server":{"services":[]}}'
TOKEN_MARKER="token-factice-journal-nginx"
CONTAINER_PORT=8080
HOST_PORT="${HOST_PORT:-8080}"
STARTUP_TIMEOUT_SECONDS=60
STOP_TIMEOUT_SECONDS=10
BASE_URL="http://localhost:${HOST_PORT}"

fail() {
  echo "ÉCHEC : $1" >&2
  docker logs "$CONTAINER" >&2 2>&1 || true
  exit 1
}

cleanup() {
  docker rm -f "$CONTAINER" "$API_CONTAINER" >/dev/null 2>&1 || true
  docker network rm "$NETWORK" >/dev/null 2>&1 || true
}

remove_api_root() {
  cleanup
  rm -rf "$API_ROOT" "$APK_ROOT"
}
trap remove_api_root EXIT

wait_for() {
  url="$1"
  elapsed=0
  until curl -fsS "$url" >/dev/null 2>&1; do
    elapsed=$((elapsed + 1))
    [ "$elapsed" -ge "$STARTUP_TIMEOUT_SECONDS" ] && fail "$url ne répond pas après ${STARTUP_TIMEOUT_SECONDS} s"
    sleep 1
  done
}

docker build -t "$IMAGE" .
cleanup
docker network create "$NETWORK" >/dev/null
mkdir -p "$API_ROOT/api"
printf '%s' "$USER_JSON" >"$API_ROOT/api/me"
printf '%s' "$ABOUT_JSON" >"$API_ROOT/about.json"
docker run -d --name "$API_CONTAINER" --network "$NETWORK" \
  --network-alias "$API_ALIAS" -v "$API_ROOT:/srv:ro" \
  busybox:1.37 httpd -f -p "$API_PORT" -h /srv >/dev/null
printf '%s' "$APK_CONTENT" >"$APK_ROOT/client.apk"
chmod 755 "$APK_ROOT"
chmod 644 "$APK_ROOT/client.apk"
docker run -d --name "$CONTAINER" --network "$NETWORK" \
  -p "${HOST_PORT}:${CONTAINER_PORT}" -v "$APK_ROOT:/apk:ro" \
  -e API_UPSTREAM="http://${API_ALIAS}:${API_PORT}" "$IMAGE" >/dev/null

wait_for "$BASE_URL/"
curl -fsS "$BASE_URL/" | grep -q '<div id="root">' \
  || fail "la page d'accueil n'est pas servie"
curl -fsSI "$BASE_URL/" | grep -qi "content-security-policy: default-src 'self'; script-src 'self'" \
  || fail "l'en-tête Content-Security-Policy est absent"
curl -fsS "$BASE_URL/login" | grep -q '<div id="root">' \
  || fail "une route de l'application ne renvoie pas index.html"
curl -fsS -e "$BASE_URL/confirm?token=$TOKEN_MARKER" -A "$TOKEN_MARKER" \
  "$BASE_URL/confirm?token=$TOKEN_MARKER" | grep -q '<div id="root">' \
  || fail "/confirm ne renvoie pas index.html"
headers="$(curl -fsSI "$BASE_URL/confirm")"
printf '%s\n' "$headers" | grep -qi 'x-content-type-options: nosniff' \
  || fail "l'en-tête X-Content-Type-Options est absent"
printf '%s\n' "$headers" | grep -qi 'referrer-policy: no-referrer' \
  || fail "l'en-tête Referrer-Policy est absent"

[ "$(curl -fsS "$BASE_URL/client.apk")" = "$APK_CONTENT" ] \
  || fail "/client.apk n'est pas servi depuis le volume /apk"
curl -fsSI "$BASE_URL/client.apk" | grep -qi "content-type: application/vnd.android.package-archive" \
  || fail "/client.apk n'a pas le type d'une application Android"

wait_for "$BASE_URL/api/me"
curl -fsS "$BASE_URL/api/me" | grep -q '"username"' \
  || fail "/api/me n'est pas relayé vers le serveur"
[ "$(curl -fsS "$BASE_URL/about.json")" = "$ABOUT_JSON" ] \
  || fail "/about.json n'est pas relayé vers le serveur"

access_logs="$(docker logs "$CONTAINER" 2>/dev/null)"
printf '%s\n' "$access_logs" |
  grep -Eq '^\{"method":"GET","path":"/confirm","status":"200","request_time":"[0-9]+\.[0-9]+"\}$' \
  || fail "le journal ne contient pas la méthode, le chemin initial, le statut et la durée"
if printf '%s\n' "$access_logs" | grep -Fq "$TOKEN_MARKER"; then
  fail "le jeton fictif apparaît dans le journal d'accès"
fi

[ "$(docker exec "$CONTAINER" id -u)" != "0" ] \
  || fail "nginx tourne sous root"

docker stop -t "$STOP_TIMEOUT_SECONDS" "$CONTAINER" >/dev/null
exit_code="$(docker inspect -f '{{.State.ExitCode}}' "$CONTAINER")"
[ "$exit_code" = "0" ] || fail "arrêt non propre (code de sortie $exit_code)"

docker rm "$CONTAINER" >/dev/null
# Sans index.html, la navigation déclenche une erreur de redirection interne.
docker run -d --name "$CONTAINER" --network "$NETWORK" \
  -p "${HOST_PORT}:${CONTAINER_PORT}" -v "$APK_ROOT:/usr/share/nginx/html:ro" \
  "$IMAGE" >/dev/null
fragment_url="$BASE_URL/confirm#token=$TOKEN_MARKER"
elapsed=0
until [ "$(curl -s -o /dev/null -w '%{http_code}' "$fragment_url")" = "500" ]; do
  elapsed=$((elapsed + 1))
  [ "$elapsed" -ge "$STARTUP_TIMEOUT_SECONDS" ] && fail "le test d’erreur ne reçoit pas de 500"
  sleep 1
done
logs="$(docker logs "$CONTAINER" 2>&1)"
printf '%s\n' "$logs" | grep -q '"path":"/confirm","status":"500"' \
  || fail "le journal d’accès ne contient pas le 500 de /confirm"
printf '%s\n' "$logs" | grep -Fq 'rewrite or internal redirection cycle' \
  || fail "le journal d’erreurs ne contient pas le diagnostic du 500"
if printf '%s\n' "$logs" | grep -Fq "$TOKEN_MARKER"; then
  fail "le jeton du fragment apparaît dans les journaux nginx"
fi

echo "OK : en-têtes, routes, proxy, APK, journal d'accès expurgé, non-root et arrêt propre"
