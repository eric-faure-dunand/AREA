import sqlite3
from common import DuplicateError

SCHEMA = """
CREATE TABLE users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT,
  confirmed INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE external_identities (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider TEXT NOT NULL,
  sub TEXT NOT NULL,
  UNIQUE (provider, sub)
);
CREATE TABLE service_connections (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  service TEXT NOT NULL,
  token_blob BLOB NOT NULL,
  UNIQUE (user_id, service)
);
CREATE TABLE workflows (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  definition TEXT NOT NULL,                 -- JSON stocké comme texte
  enabled INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE seen_events (
  hook_id TEXT NOT NULL,
  event_id TEXT NOT NULL,
  seen_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (hook_id, event_id)
);
CREATE TABLE runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workflow_id INTEGER NOT NULL REFERENCES workflows(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  duration_ms INTEGER NOT NULL
);
CREATE INDEX runs_wf ON runs(workflow_id);
"""
import json, os


def prepare(cfg):
    for ext in ("", "-wal", "-shm"):
        try:
            os.remove(cfg["sqlite_path"] + ext)
        except FileNotFoundError:
            pass
    c = sqlite3.connect(cfg["sqlite_path"])
    c.executescript(SCHEMA)
    c.close()


class Backend:
    name = "sqlite"

    def __init__(self, cfg, role=None):
        self.path = cfg["sqlite_path"]
        # timeout = attente maximale (s) d'un verrou avant l'erreur « database is locked »
        self.c = sqlite3.connect(self.path, timeout=cfg.get("sqlite_timeout", 5), isolation_level=None)
        self.c.execute("PRAGMA foreign_keys=ON")
        self.c.execute("PRAGMA journal_mode=WAL")

    def close(self):
        self.c.close()

    def _insert_id(self, sql, params):
        try:
            return self.c.execute(sql, params).lastrowid
        except sqlite3.IntegrityError as e:
            raise DuplicateError(str(e))

    def create_user(self, email, username, pwhash=None):
        return self._insert_id("INSERT INTO users(email,username,password_hash) VALUES (?,?,?)",
                               (email, username, pwhash))

    def link_identity(self, user_id, provider, sub):
        return self._insert_id("INSERT INTO external_identities(user_id,provider,sub) VALUES (?,?,?)",
                               (user_id, provider, sub))

    def user_by_identity(self, provider, sub):
        r = self.c.execute("SELECT user_id FROM external_identities WHERE provider=? AND sub=?",
                           (provider, sub)).fetchone()
        return r[0] if r else None

    def user_by_username(self, username):
        return self.c.execute("SELECT id, username FROM users WHERE username=?", (username,)).fetchone()

    def put_connection(self, user_id, service, blob):
        return self._insert_id("INSERT INTO service_connections(user_id,service,token_blob) VALUES (?,?,?)",
                               (user_id, service, blob))

    def get_connection(self, user_id, service):
        r = self.c.execute("SELECT token_blob FROM service_connections WHERE user_id=? AND service=?",
                           (user_id, service)).fetchone()
        return bytes(r[0]) if r else None

    def save_workflow(self, user_id, name, definition):
        return self._insert_id("INSERT INTO workflows(user_id,name,definition) VALUES (?,?,?)",
                               (user_id, name, json.dumps(definition)))

    def get_workflow(self, wid):
        return json.loads(self.c.execute("SELECT definition FROM workflows WHERE id=?", (wid,)).fetchone()[0])

    def mark_event_seen(self, hook_id, event_id):
        cur = self.c.execute("INSERT OR IGNORE INTO seen_events(hook_id,event_id) VALUES (?,?)", (hook_id, event_id))
        return cur.rowcount == 1

    def count_events(self):
        return self.c.execute("SELECT count(*) FROM seen_events").fetchone()[0]

    def insert_runs(self, workflow_id, rows):
        self.c.execute("BEGIN")
        self.c.executemany("INSERT INTO runs(workflow_id,status,duration_ms) VALUES (?,?,?)",
                           [(workflow_id, s, d) for s, d in rows])
        self.c.execute("COMMIT")

    def insert_run(self, workflow_id, status, duration_ms):
        self.c.execute("INSERT INTO runs(workflow_id,status,duration_ms) VALUES (?,?,?)",
                       (workflow_id, status, duration_ms))

    def count_runs(self):
        return self.c.execute("SELECT count(*) FROM runs").fetchone()[0]

    def aggregate_runs(self):
        r = self.c.execute("SELECT count(*), sum(status='failed'), avg(duration_ms) FROM runs").fetchone()
        return r[0], r[1], float(r[2])

    def delete_user(self, user_id):
        self.c.execute("DELETE FROM users WHERE id=?", (user_id,))

    def orphan_counts(self, user_id):
        out = {}
        for t in ("external_identities", "service_connections", "workflows"):
            out[t] = self.c.execute(f"SELECT count(*) FROM {t} WHERE user_id=?", (user_id,)).fetchone()[0]
        return out
