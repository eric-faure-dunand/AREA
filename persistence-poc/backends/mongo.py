"""Backend MongoDB. ATTENTION : ce code N'A PAS été exécuté contre un vrai serveur
dans l'environnement de rédaction (binaire mongod non téléchargeable). Il doit être
lancé sur une machine avec Docker : `docker run -p 27017:27017 mongo:7`.
"""
import pymongo
from pymongo import errors, MongoClient
from common import DuplicateError


def prepare(cfg):
    c = MongoClient(cfg["mongo_uri"])
    c.drop_database("area_poc")
    db = c.area_poc
    db.users.create_index("email", unique=True)
    db.users.create_index("username", unique=True)
    db.external_identities.create_index([("provider", 1), ("sub", 1)], unique=True)
    db.service_connections.create_index([("user_id", 1), ("service", 1)], unique=True)
    db.seen_events.create_index([("hook_id", 1), ("event_id", 1)], unique=True)
    db.runs.create_index("workflow_id")
    c.close()


class Backend:
    name = "mongodb"

    def __init__(self, cfg, role=None):
        self.client = MongoClient(cfg["mongo_uri"], **cfg.get("mongo_kwargs", {}))
        self.db = self.client.area_poc

    def close(self):
        self.client.close()

    def _insert(self, coll, doc):
        try:
            return self.db[coll].insert_one(doc).inserted_id
        except errors.DuplicateKeyError as e:
            raise DuplicateError(str(e))

    def create_user(self, email, username, pwhash=None):
        return self._insert("users", {"email": email, "username": username, "password_hash": pwhash, "confirmed": False})

    def link_identity(self, user_id, provider, sub):
        return self._insert("external_identities", {"user_id": user_id, "provider": provider, "sub": sub})

    def user_by_identity(self, provider, sub):
        d = self.db.external_identities.find_one({"provider": provider, "sub": sub})
        return d["user_id"] if d else None

    def user_by_username(self, username):
        # la valeur est passée comme chaîne ; un dict {"$ne": None} issu d'une entrée utilisateur
        # non validée changerait le sens de la requête (injection d'opérateurs)
        d = self.db.users.find_one({"username": username})
        return (d["_id"], d["username"]) if d else None

    def put_connection(self, user_id, service, blob):
        return self._insert("service_connections", {"user_id": user_id, "service": service, "token_blob": blob})

    def get_connection(self, user_id, service):
        d = self.db.service_connections.find_one({"user_id": user_id, "service": service})
        return bytes(d["token_blob"]) if d else None

    def save_workflow(self, user_id, name, definition):
        return self._insert("workflows", {"user_id": user_id, "name": name, "definition": definition, "enabled": True})

    def get_workflow(self, wid):
        return self.db.workflows.find_one({"_id": wid})["definition"]

    def mark_event_seen(self, hook_id, event_id):
        try:
            self.db.seen_events.insert_one({"hook_id": hook_id, "event_id": event_id})
            return True
        except errors.DuplicateKeyError:
            return False

    def count_events(self):
        return self.db.seen_events.count_documents({})

    def insert_runs(self, workflow_id, rows):
        self.db.runs.insert_many([{"workflow_id": workflow_id, "status": s, "duration_ms": d} for s, d in rows])

    def insert_run(self, workflow_id, status, duration_ms):
        self.db.runs.insert_one({"workflow_id": workflow_id, "status": status, "duration_ms": duration_ms})

    def count_runs(self):
        return self.db.runs.count_documents({})

    def aggregate_runs(self):
        r = list(self.db.runs.aggregate([{"$group": {
            "_id": None, "n": {"$sum": 1},
            "failed": {"$sum": {"$cond": [{"$eq": ["$status", "failed"]}, 1, 0]}},
            "avg": {"$avg": "$duration_ms"}}}]))[0]
        return r["n"], r["failed"], float(r["avg"])

    def delete_user(self, user_id):
        # pas de clé étrangère ni de cascade : suppression explicite, collection par collection,
        # sans atomicité garantie hors transaction (qui exige un replica set)
        wids = [w["_id"] for w in self.db.workflows.find({"user_id": user_id}, {"_id": 1})]
        self.db.runs.delete_many({"workflow_id": {"$in": wids}})
        for coll in ("workflows", "service_connections", "external_identities"):
            self.db[coll].delete_many({"user_id": user_id})
        self.db.users.delete_one({"_id": user_id})

    def orphan_counts(self, user_id):
        return {t: self.db[t].count_documents({"user_id": user_id})
                for t in ("external_identities", "service_connections", "workflows")}
