import psycopg
from psycopg import errors
from psycopg.types.json import Jsonb
from common import DuplicateError

SCHEMA = """
CREATE TABLE users (
  id BIGSERIAL PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT,                       -- NULL pour un compte créé via OIDC
  confirmed BOOLEAN NOT NULL DEFAULT FALSE
);
CREATE TABLE external_identities (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider TEXT NOT NULL,
  sub TEXT NOT NULL,
  UNIQUE (provider, sub)
);
CREATE TABLE service_connections (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  service TEXT NOT NULL,
  token_blob BYTEA NOT NULL,                -- chiffré par l'application (AES-GCM)
  UNIQUE (user_id, service)
);
CREATE TABLE workflows (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  definition JSONB NOT NULL,
  enabled BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE TABLE seen_events (
  hook_id TEXT NOT NULL,
  event_id TEXT NOT NULL,
  seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (hook_id, event_id)
);
CREATE TABLE runs (
  id BIGSERIAL PRIMARY KEY,
  workflow_id BIGINT NOT NULL REFERENCES workflows(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  duration_ms INTEGER NOT NULL
);
CREATE INDEX runs_wf ON runs(workflow_id);
"""

GRANTS = """
CREATE ROLE app_api LOGIN PASSWORD 'apipw';
CREATE ROLE app_worker LOGIN PASSWORD 'workerpw';
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_api;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO app_api, app_worker;
GRANT SELECT ON workflows TO app_worker;
GRANT SELECT, UPDATE ON service_connections TO app_worker;
GRANT SELECT, INSERT ON seen_events, runs TO app_worker;
"""


def admin_dsn(cfg, db="postgres"):
    return f"host={cfg['host']} port={cfg['port']} user=poc_admin password=adminpw dbname={db}"


def prepare(cfg):
    """Crée une base neuve, le schéma et les deux rôles (API, worker)."""
    with psycopg.connect(admin_dsn(cfg), autocommit=True) as c:
        c.execute("DROP DATABASE IF EXISTS area_poc WITH (FORCE)")
        c.execute("DROP ROLE IF EXISTS app_api")
        c.execute("DROP ROLE IF EXISTS app_worker")
        c.execute("CREATE DATABASE area_poc ENCODING 'UTF8' TEMPLATE template0")
    with psycopg.connect(admin_dsn(cfg, "area_poc"), autocommit=True) as c:
        c.execute(SCHEMA)
        c.execute(GRANTS)


class Backend:
    name = "postgresql"

    def __init__(self, cfg, role="app_api"):
        pw = {"app_api": "apipw", "app_worker": "workerpw"}[role]
        self.c = psycopg.connect(f"host={cfg['host']} port={cfg['port']} user={role} password={pw} dbname=area_poc",
                                 autocommit=True)

    def close(self):
        self.c.close()

    def _insert_id(self, sql, params):
        try:
            return self.c.execute(sql + " RETURNING id", params).fetchone()[0]
        except errors.UniqueViolation as e:
            raise DuplicateError(str(e).splitlines()[0])

    def create_user(self, email, username, pwhash=None):
        return self._insert_id("INSERT INTO users(email,username,password_hash) VALUES (%s,%s,%s)",
                               (email, username, pwhash))

    def link_identity(self, user_id, provider, sub):
        return self._insert_id("INSERT INTO external_identities(user_id,provider,sub) VALUES (%s,%s,%s)",
                               (user_id, provider, sub))

    def user_by_identity(self, provider, sub):
        r = self.c.execute("SELECT user_id FROM external_identities WHERE provider=%s AND sub=%s",
                           (provider, sub)).fetchone()
        return r[0] if r else None

    def user_by_username(self, username):
        r = self.c.execute("SELECT id, username FROM users WHERE username=%s", (username,)).fetchone()
        return r

    def put_connection(self, user_id, service, blob):
        return self._insert_id("INSERT INTO service_connections(user_id,service,token_blob) VALUES (%s,%s,%s)",
                               (user_id, service, blob))

    def get_connection(self, user_id, service):
        r = self.c.execute("SELECT token_blob FROM service_connections WHERE user_id=%s AND service=%s",
                           (user_id, service)).fetchone()
        return bytes(r[0]) if r else None

    def save_workflow(self, user_id, name, definition):
        return self._insert_id("INSERT INTO workflows(user_id,name,definition) VALUES (%s,%s,%s)",
                               (user_id, name, Jsonb(definition)))

    def get_workflow(self, wid):
        return self.c.execute("SELECT definition FROM workflows WHERE id=%s", (wid,)).fetchone()[0]

    def mark_event_seen(self, hook_id, event_id):
        cur = self.c.execute("INSERT INTO seen_events(hook_id,event_id) VALUES (%s,%s) ON CONFLICT DO NOTHING",
                             (hook_id, event_id))
        return cur.rowcount == 1

    def count_events(self):
        return self.c.execute("SELECT count(*) FROM seen_events").fetchone()[0]

    def insert_runs(self, workflow_id, rows):
        with self.c.cursor() as cur:
            cur.executemany("INSERT INTO runs(workflow_id,status,duration_ms) VALUES (%s,%s,%s)",
                            [(workflow_id, s, d) for s, d in rows])

    def insert_run(self, workflow_id, status, duration_ms):
        self.c.execute("INSERT INTO runs(workflow_id,status,duration_ms) VALUES (%s,%s,%s)",
                       (workflow_id, status, duration_ms))

    def count_runs(self):
        return self.c.execute("SELECT count(*) FROM runs").fetchone()[0]

    def aggregate_runs(self):
        r = self.c.execute("SELECT count(*), count(*) FILTER (WHERE status='failed'), avg(duration_ms) FROM runs").fetchone()
        return r[0], r[1], float(r[2])

    def delete_user(self, user_id):
        self.c.execute("DELETE FROM users WHERE id=%s", (user_id,))

    def orphan_counts(self, user_id):
        out = {}
        for t in ("external_identities", "service_connections", "workflows"):
            out[t] = self.c.execute(f"SELECT count(*) FROM {t} WHERE user_id=%s", (user_id,)).fetchone()[0]
        return out
