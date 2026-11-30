"""Données et règles communes aux trois candidats (PostgreSQL, SQLite, MongoDB).

La validation du workflow et le chiffrement des jetons sont VOLONTAIREMENT faits
côté application : ainsi les trois candidats stockent exactement les mêmes
objets, et la comparaison porte sur le stockage, pas sur la logique.
"""
import os
import re
from cryptography.hazmat.primitives.ciphers.aead import AESGCM


class DuplicateError(Exception):
    """Violation d'unicité remontée de façon uniforme par chaque backend."""


# --- Catalogue déclaré : clés que chaque type de nœud peut publier -----------
CATALOG = {
    "github.issue_opened": {"kind": "trigger",
                            "publishes": ["issue_number", "issue_title", "issue_url", "author", "repository"]},
    "discord.send_message": {"kind": "reaction", "publishes": ["message_id"]},
    "gmail.send_message": {"kind": "reaction", "publishes": ["message_id"]},
    "calendar.create_event": {"kind": "reaction", "publishes": ["event_url"]},
    "github.comment": {"kind": "reaction", "publishes": ["comment_url"]},
}
REACTION_TYPES = [k for k, v in CATALOG.items() if v["kind"] == "reaction"]
REF = re.compile(r"\{\{\s*([A-Za-z0-9_]+)\.([A-Za-z0-9_]+)\s*\}\}")


def build_workflow(n_reactions, with_condition=True):
    """Workflow avec n réactions : trigger -> r1 -> [condition -> branche vraie / fausse]."""
    nodes = [{"id": "trigger", "type": "trigger", "action": "github.issue_opened"}]
    reactions = []
    for i in range(1, n_reactions + 1):
        t = REACTION_TYPES[i % len(REACTION_TYPES)]
        prev_ref = "trigger.issue_title" if i == 1 else None
        params = {"text": "{{ trigger.issue_title }} par {{ trigger.author }}"}
        reactions.append({"id": f"node_{i}", "type": "reaction", "reaction": t, "params": params, "next": None})
    if not with_condition or n_reactions < 3:
        chain = reactions
        for a, b in zip(chain, chain[1:]):
            a["next"] = b["id"]
        nodes[0]["next"] = chain[0]["id"] if chain else None
        return {"version": 1, "nodes": nodes + chain}
    # r1 avant la condition, puis le reste réparti en deux branches
    head, rest = reactions[0], reactions[1:]
    cut = max(1, len(rest) - max(1, len(rest) // 3))
    true_b, false_b = rest[:cut], rest[cut:]
    for chain in (true_b, false_b):
        for a, b in zip(chain, chain[1:]):
            a["next"] = b["id"]
    cond = {"id": "cond", "type": "condition",
            "expr": {"left": "{{ trigger.repository }}", "op": "equals", "right": "AREA"},
            "true": true_b[0]["id"], "false": false_b[0]["id"] if false_b else None}
    head["next"] = "cond"
    nodes[0]["next"] = head["id"]
    # une réaction de la branche vraie réutilise le résultat de r1
    true_b[-1]["params"] = {"text": "Notifié : {{ %s.%s }}" % (head["id"], CATALOG[head["reaction"]]["publishes"][0])}
    return {"version": 1, "nodes": nodes + [head, cond] + true_b + false_b}


def validate_workflow(defn):
    """Règles de structure du sujet, vérifiées à l'enregistrement. Renvoie la liste des erreurs."""
    errors = []
    nodes = {n["id"]: n for n in defn.get("nodes", [])}
    if len(nodes) != len(defn.get("nodes", [])):
        errors.append("identifiants de nœuds dupliqués")
    triggers = [n for n in nodes.values() if n["type"] == "trigger"]
    conds = [n for n in nodes.values() if n["type"] == "condition"]
    if len(triggers) != 1:
        errors.append("il faut exactement un trigger")
        return errors
    if len(conds) > 1:
        errors.append("au plus une condition")
    # parcours depuis le trigger : un chemin = un ensemble d'ancêtres
    seen, preds = set(), {}
    def succ(n):
        if n["type"] == "condition":
            return [x for x in (n.get("true"), n.get("false")) if x]
        return [n["next"]] if n.get("next") else []
    def walk(nid, path):
        n = nodes.get(nid)
        if n is None:
            errors.append(f"successeur inconnu : {nid}")
            return
        if nid in seen:
            errors.append(f"fusion ou cycle sur {nid}")
            return
        seen.add(nid)
        # références : uniquement vers un ancêtre, et une clé déclarée
        params = n.get("params", {}) or {}
        texts = [str(v) for v in params.values()]
        if n["type"] == "condition":
            texts += [str(n["expr"]["left"]), str(n["expr"]["right"])]
        for t in texts:
            for ref_node, key in REF.findall(t):
                if ref_node not in path and ref_node != nid:
                    errors.append(f"{nid} référence {ref_node} qui n'est pas un ancêtre")
                    continue
                src = nodes.get(ref_node)
                if src is None:
                    errors.append(f"{nid} référence un nœud inconnu : {ref_node}")
                    continue
                ntype = src.get("action") or src.get("reaction")
                if key not in CATALOG.get(ntype, {}).get("publishes", []):
                    errors.append(f"{nid} référence une clé non déclarée : {ref_node}.{key}")
        for s in succ(n):
            walk(s, path | {nid})
    walk(triggers[0]["id"], set())
    if set(nodes) - seen:
        errors.append("nœuds inaccessibles : " + ", ".join(sorted(set(nodes) - seen)))
    return errors


# --- Chiffrement authentifié des jetons (décision applicative, voir SEC-CRYPTO)
def _key():
    return bytes.fromhex(os.environ.get("POC_TOKEN_KEY", "00" * 31 + "01"))


def encrypt_token(token: str, key_version: int = 1) -> bytes:
    nonce = os.urandom(12)
    ct = AESGCM(_key()).encrypt(nonce, token.encode(), bytes([key_version]))
    return bytes([key_version]) + nonce + ct


def decrypt_token(blob: bytes) -> str:
    ver, nonce, ct = blob[0], blob[1:13], blob[13:]
    return AESGCM(_key()).decrypt(nonce, ct, bytes([ver])).decode()
