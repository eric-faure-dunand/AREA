#!/usr/bin/env sh
# Démarre PostgreSQL 16 dans un répertoire temporaire, sans port TCP.
set -eu

cd "$(dirname "$0")/../.."

PG_BIN_DIR="${PG_BIN_DIR:-/usr/lib/postgresql/16/bin}"
case "$("$PG_BIN_DIR/postgres" --version)" in
  "postgres (PostgreSQL) 16."*) ;;
  *) echo "Les tests requièrent PostgreSQL 16." >&2; exit 1 ;;
esac

TEST_DIR=$(mktemp -d /tmp/area-postgres-test.XXXXXX)
cleanup() {
  if [ -f "$TEST_DIR/data/postmaster.pid" ]; then
    "$PG_BIN_DIR/pg_ctl" -D "$TEST_DIR/data" -m fast -w stop >/dev/null || return 1
  fi
  rm -rf "$TEST_DIR"
}
trap cleanup EXIT
trap 'exit 1' HUP INT TERM

"$PG_BIN_DIR/initdb" -D "$TEST_DIR/data" -U area_test --auth=trust --no-locale >/dev/null
"$PG_BIN_DIR/pg_ctl" -D "$TEST_DIR/data" -l "$TEST_DIR/postgres.log" \
  -o "-c listen_addresses='' -p 5432 -k $TEST_DIR" -w start

./node_modules/.bin/tsc -p tsconfig.json
AREA_TEST_POSTGRES_SOCKET="$TEST_DIR" node --test \
  dist/test/db/schema.integration.js dist/test/database/database.integration.js \
  dist/test/auth/auth.integration.js dist/test/auth/accountConfirmation.integration.js \
  dist/test/serviceConnections/serviceConnections.integration.js \
  dist/test/workflows/workflows.integration.js \
  dist/test/serviceOAuth/serviceOAuth.integration.js
