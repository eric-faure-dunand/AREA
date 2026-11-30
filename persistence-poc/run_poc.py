#!/usr/bin/env python3
"""Lance les scénarios de PoC de persistance contre un candidat.

Usage : python3 run_poc.py postgres|sqlite|mongo
Variables : PG_HOST, PG_PORT, SQLITE_PATH, MONGO_URI, PG_RESTART_CMD (optionnelle)
"""
import importlib, json, multiprocessing as mp, os, shlex, subprocess, sys, time, copy, glob
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.setrecursionlimit(10000)
from common import (DuplicateError, build_workflow, validate_workflow, encrypt_token, decrypt_token)
from cryptography.exceptions import InvalidTag

HERE = os.path.dirname(os.path.abspath(__file__))
CFG = {
    "host": os.environ.get("PG_HOST", "127.0.0.1"),
    "port": os.environ.get("PG_PORT", "54329"),
    "sqlite_path": os.environ.get("SQLITE_PATH", "/tmp/area_poc.sqlite"),
    "mongo_uri": os.environ.get("MONGO_URI", "mongodb://127.0.0.1:27017"),
    "mongo_kwargs": {"serverSelectionTimeoutMS": 2000},
    "pg_restart_cmd": os.environ.get("PG_RESTART_CMD"),
}
MODULES = {"postgres": "backends.postgres", "sqlite": "backends.sqlite", "mongo": "backends.mongo"}
SECRET = "gho_SECRET_TOKEN_0123456789"
SCENARIOS = []


def scenario(sid, title, criteria):
    def deco(fn):
        SCENARIOS.append((sid, title, criteria, fn))
        return fn
    return deco


def mod(bk):
    return importlib.import_module(MODULES[bk])


# --- workers (niveau module pour multiprocessing « spawn ») -------------------
def _w_dedup(args):
    bk, cfg, ids, start_at = args
    b = mod(bk).Backend(cfg)
    time.sleep(max(0, start_at - time.time()))   # départ synchronisé : vraie contention
    new = sum(1 for i in ids if b.mark_event_seen("hook-A", i))
    b.close()
    return new


def _w_runs(args):
    bk, cfg, wid, n, start_at = args
    b = mod(bk).Backend(cfg, role="app_api")
    time.sleep(max(0, start_at - time.time()))
    errs, first, t0 = 0, None, time.time()
    for i in range(n):
        try:
            b.insert_run(wid, "ok", i % 50)
        except Exception as e:
            errs += 1; first = first or repr(e)[:120]
    b.close()
    return errs, first, time.time() - t0


def _w_events(args):
    bk, cfg, n, start_at = args
    b = mod(bk).Backend(cfg, role="app_worker")
    time.sleep(max(0, start_at - time.time()))
    errs, first, t0 = 0, None, time.time()
    for i in range(n):
        try:
            b.mark_event_seen("hook-B", f"e{i}")
        except Exception as e:
            errs += 1; first = first or repr(e)[:120]
    b.close()
    return errs, first, time.time() - t0


# --- scénarios -----------------------------------------------------------------
@scenario("S1", "Intégrité relationnelle : comptes, identités OIDC, connexions", "E2, P1")
def s1(bk, B, cfg):
    a = B.create_user("a@x.fr", "alice", "hash")
    b2 = B.create_user("b@x.fr", "bob")  # compte sans mot de passe (OIDC seul)
    checks = {}
    def dup(fn):
        try:
            fn(); return False
        except DuplicateError:
            return True
    checks["email_dupliqué_refusé"] = dup(lambda: B.create_user("a@x.fr", "alice2"))
    checks["username_dupliqué_refusé"] = dup(lambda: B.create_user("c@x.fr", "alice"))
    B.link_identity(a, "google", "sub-1")
    checks["même_(provider,sub)_refusé"] = dup(lambda: B.link_identity(a, "google", "sub-1"))
    checks["(provider,sub)_pris_à_un_autre_compte_refusé"] = dup(lambda: B.link_identity(b2, "google", "sub-1"))
    B.link_identity(a, "github", "sub-1")  # même sub, autre fournisseur : autorisé
    checks["même_sub_autre_fournisseur_accepté"] = True
    checks["identité_retrouve_le_bon_compte"] = B.user_by_identity("google", "sub-1") == a
    B.put_connection(a, "github", encrypt_token(SECRET))
    checks["connexion_unique_par_(user,service)"] = dup(lambda: B.put_connection(a, "github", b"x"))
    return all(checks.values()), checks


@scenario("S2", "Workflow à nombre variable de réactions + règles de validation", "E3, P2")
def s2(bk, B, cfg):
    uid = B.create_user("w@x.fr", "wuser")
    out, ok = {}, True
    for n in (6, 50, 500):
        d = build_workflow(n)
        errs = validate_workflow(d)
        t0 = time.time(); wid = B.save_workflow(uid, f"wf{n}", d); t_save = time.time() - t0
        t0 = time.time(); back = B.get_workflow(wid); t_get = time.time() - t0
        react = sum(1 for x in back["nodes"] if x["type"] == "reaction")
        same = back == d
        out[f"{n}_réactions"] = {"valide": not errs, "réactions_relues": react, "identique": same,
                                 "octets_json": len(json.dumps(d)), "ms_save": round(t_save*1000, 1), "ms_get": round(t_get*1000, 1)}
        ok &= (not errs) and same and react == n
    # workflow linéaire sans condition et avec une seule réaction : valides
    for n in (1, 2):
        d = build_workflow(n, with_condition=False)
        out[f"sans_condition_{n}"] = not validate_workflow(d)
        ok &= out[f"sans_condition_{n}"]
    # rejets (logique applicative, identique pour les trois candidats)
    base = build_workflow(6)
    def mut(f):
        d = copy.deepcopy(base); f(d); return validate_workflow(d)
    rej = {
        "clé_non_déclarée": bool(mut(lambda d: d["nodes"][1].update(params={"t": "{{ trigger.nokey }}"}))),
        "référence_vers_un_nœud_postérieur": bool(mut(lambda d: d["nodes"][1].update(params={"t": "{{ node_3.message_id }}"}))),
        "deux_conditions": bool(mut(lambda d: d["nodes"].append({"id": "c2", "type": "condition",
                         "expr": {"left": "a", "op": "equals", "right": "b"}, "true": None, "false": None}))),
        "fusion_de_branches": bool(mut(lambda d: [n for n in d["nodes"] if n["id"] == "node_6"][0].update(next="node_3"))),
    }
    out["rejets"] = rej
    ok &= all(rej.values())
    empty = copy.deepcopy(base)
    [n for n in empty["nodes"] if n["type"] == "condition"][0]["false"] = None
    out["branche_vide_acceptée_(décision_à_confirmer)"] = not validate_workflow(empty)
    return ok, out


@scenario("S3", "Déduplication d'événements : 2 processus, mêmes 1000 événements", "E2, P3")
def s3(bk, B, cfg):
    ids = [f"evt-{i}" for i in range(1000)]
    rev = list(reversed(ids))
    ctx = mp.get_context("spawn")
    t0 = time.time()
    with ctx.Pool(2) as p:
        start = time.time() + 2
        r = p.map(_w_dedup, [(bk, cfg, ids, start), (bk, cfg, rev, start)])
    dt = time.time() - t0
    rows = B.count_events()
    return (sum(r) == 1000 and rows == 1000), {"nouveaux_par_processus": r, "total_nouveaux": sum(r),
                                                 "lignes_en_base": rows, "secondes": round(dt, 2)}


@scenario("S4", "Écritures concurrentes API + worker (2 processus, 2000 écritures chacun)", "E4, P4")
def s4(bk, B, cfg):
    uid = B.create_user("r@x.fr", "ruser")
    wid = B.save_workflow(uid, "wf", build_workflow(3))
    ctx = mp.get_context("spawn")
    with ctx.Pool(2) as p:
        start = time.time() + 2
        ra = p.apply_async(_w_runs, ((bk, cfg, wid, 2000, start),))
        rb = p.apply_async(_w_events, ((bk, cfg, 2000, start),))
        (ea, fa, ta), (eb, fb, tb) = ra.get(), rb.get()
    out = {"erreurs_api": ea, "erreurs_worker": eb, "premières_erreurs": [fa, fb],
           "secondes_api": round(ta, 2), "secondes_worker": round(tb, 2),
           "runs_en_base": B.count_runs(), "événements_en_base": B.count_events()}
    ok = ea == 0 and eb == 0 and out["runs_en_base"] == 2000
    if bk == "sqlite":  # même test sans attente de verrou, pour montrer le comportement par défaut
        cfg2 = dict(cfg, sqlite_timeout=0)
        with ctx.Pool(2) as p:
            start = time.time() + 2
            ra = p.apply_async(_w_runs, ((bk, cfg2, wid, 2000, start),))
            rb = p.apply_async(_w_events, ((bk, cfg2, 2000, start),))
            (ea2, fa2, _), (eb2, fb2, _) = ra.get(), rb.get()
        out["sans_attente_de_verrou_(timeout=0)"] = {"erreurs_api": ea2, "erreurs_worker": eb2, "exemple": fa2 or fb2}
    return ok, out


@scenario("S5", "Jetons chiffrés : le dump ne révèle rien, l'altération est détectée", "S2, P5.2")
def s5(bk, B, cfg):
    uid = B.create_user("t@x.fr", "tuser")
    B.put_connection(uid, "gh_chiffré", encrypt_token(SECRET))
    B.put_connection(uid, "gh_clair_(témoin)", SECRET.encode())  # témoin : ce que verrait un dump sans chiffrement
    out = {}
    blob = B.get_connection(uid, "gh_chiffré")
    out["relecture_déchiffrée_identique"] = decrypt_token(blob) == SECRET
    out["clair_absent_du_blob"] = SECRET.encode() not in blob
    # dump brut
    dump = b""
    if bk == "postgres":
        env = dict(os.environ, PGPASSWORD="adminpw")
        dump = subprocess.run(["pg_dump", "-h", cfg["host"], "-p", cfg["port"], "-U", "poc_admin", "area_poc"],
                              capture_output=True, env=env).stdout
    elif bk == "sqlite":
        B.c.execute("PRAGMA wal_checkpoint(FULL)")
        dump = open(cfg["sqlite_path"], "rb").read()
    if dump:
        # pg_dump écrit les bytea en hexadécimal : on cherche donc le clair ET sa forme hexadécimale
        out["occurrences_du_jeton_dans_le_dump"] = dump.count(SECRET.encode()) + dump.count(SECRET.encode().hex().encode())
        out["lecture_dump_'témoin'_en_clair_visible"] = out["occurrences_du_jeton_dans_le_dump"] >= 1
        # le blob chiffré apparaît dans le dump, le clair n'apparaît QUE pour le témoin
        out["clair_visible_uniquement_pour_le_témoin"] = out["occurrences_du_jeton_dans_le_dump"] == 1
    tamper = {}
    for label, pos in (("octet_de_version", 0), ("nonce", 5), ("chiffré", 20), ("tag", len(blob) - 1)):
        bad = bytearray(blob); bad[pos] ^= 1
        try:
            decrypt_token(bytes(bad)); tamper[label] = "NON DÉTECTÉ"
        except InvalidTag:
            tamper[label] = "détecté"
    out["altération_d'un_octet"] = tamper
    ok = (out["relecture_déchiffrée_identique"] and out["clair_absent_du_blob"]
          and all(v == "détecté" for v in tamper.values())
          and (not dump or out["clair_visible_uniquement_pour_le_témoin"]))
    return ok, out


@scenario("S6", "Moindre privilège et injection", "S1, S3, P5.1, P5.5")
def s6(bk, B, cfg):
    out = {}
    evil = "x'); DROP TABLE users;--"
    B.create_user("i@x.fr", evil)
    got = B.user_by_username(evil)
    out["valeur_malveillante_stockée_et_relue_telle_quelle"] = bool(got) and got[1] == evil
    out["autre_valeur_(' OR '1'='1)_ne_renvoie_rien"] = B.user_by_username("' OR '1'='1") is None
    out["table_users_intacte"] = B.c.execute("SELECT count(*) FROM users").fetchone()[0] >= 1 if bk != "mongo" else B.db.users.count_documents({}) >= 1
    ok = all(out.values())
    if bk == "postgres":
        import psycopg
        w = mod(bk).Backend(cfg, role="app_worker")
        def denied(fn):
            try:
                fn(); return False
            except psycopg.errors.InsufficientPrivilege:
                return True
        out["worker_ne_peut_pas_lire_users"] = denied(lambda: w.c.execute("SELECT * FROM users"))
        out["worker_ne_peut_pas_modifier_workflows"] = denied(lambda: w.c.execute("DELETE FROM workflows"))
        out["api_ne_peut_pas_supprimer_une_table"] = denied(lambda: B.c.execute("DROP TABLE runs"))
        out["api_ne_peut_pas_créer_une_table"] = denied(lambda: B.c.execute("CREATE TABLE evil(x int)"))
        w.close()
        ok &= all(v for k, v in out.items() if k.startswith(("worker", "api")))
    else:
        out["rôles_distincts_dans_le_moteur"] = "NON APPLICABLE (SQLite : droits du fichier uniquement)" if bk == "sqlite" else "à tester"
    return ok, out


@scenario("S7", "Agrégation de 10 000 runs (nombre, taux d'échec, durée moyenne)", "P6")
def s7(bk, B, cfg):
    uid = B.create_user("g@x.fr", "guser")
    wid = B.save_workflow(uid, "wf", build_workflow(3))
    rows = [("failed" if i % 7 == 0 else "ok", 10 + (i % 90)) for i in range(10000)]
    t0 = time.time(); B.insert_runs(wid, rows); t_ins = time.time() - t0
    exp = (10000, sum(1 for s, _ in rows if s == "failed"), sum(d for _, d in rows) / 10000)
    best = 1e9
    for _ in range(5):
        t0 = time.time(); got = B.aggregate_runs(); best = min(best, time.time() - t0)
    ok = got[0] == exp[0] and got[1] == exp[1] and abs(got[2] - exp[2]) < 1e-6
    return ok, {"attendu": exp, "obtenu": got, "ms_insertion_10000": round(t_ins*1000, 1), "ms_agrégation_(meilleur_de_5)": round(best*1000, 2)}


@scenario("S8", "Sauvegarde puis restauration après destruction de données", "P6 (SYS-BACKUP)")
def s8(bk, B, cfg):
    uid = B.create_user("s@x.fr", "suser")
    B.put_connection(uid, "gh", encrypt_token(SECRET))
    wid = B.save_workflow(uid, "wf", build_workflow(6))
    out = {}
    if bk == "postgres":
        env = dict(os.environ, PGPASSWORD="adminpw")
        f = "/tmp/area_poc.dump"
        t0 = time.time()
        subprocess.run(["pg_dump", "-Fc", "-h", cfg["host"], "-p", cfg["port"], "-U", "poc_admin", "-f", f, "area_poc"],
                       check=True, env=env)
        out["ms_sauvegarde"] = round((time.time() - t0) * 1000)
        subprocess.run(["psql", "-h", cfg["host"], "-p", cfg["port"], "-U", "poc_admin", "-d", "area_poc", "-q",
                        "-c", "TRUNCATE users CASCADE"], check=True, env=env)
        out["données_détruites"] = B.get_connection(uid, "gh") is None
        t0 = time.time()
        r = subprocess.run(["pg_restore", "-h", cfg["host"], "-p", cfg["port"], "-U", "poc_admin", "-d", "area_poc",
                            "--clean", "--if-exists", f], env=env, capture_output=True, text=True)
        out["ms_restauration"] = round((time.time() - t0) * 1000)
        out["pg_restore_code_retour"] = r.returncode
        B.close()
        B2 = mod(bk).Backend(cfg)   # reconnexion avec le rôle applicatif : les droits ont-ils survécu ?
        blob = B2.get_connection(uid, "gh")
        out["jeton_relu_après_restauration"] = blob is not None and decrypt_token(blob) == SECRET
        out["workflow_relu_après_restauration"] = B2.get_workflow(wid) == build_workflow(6)
        B2.close()
        ok = out["données_détruites"] and out["jeton_relu_après_restauration"] and out["workflow_relu_après_restauration"]
        return ok, out
    if bk == "sqlite":
        import sqlite3, shutil
        B.c.execute("PRAGMA wal_checkpoint(FULL)")
        t0 = time.time()
        src = sqlite3.connect(cfg["sqlite_path"]); dst = sqlite3.connect("/tmp/area_poc.backup")
        src.backup(dst); dst.close(); src.close()
        out["ms_sauvegarde"] = round((time.time() - t0) * 1000)
        B.c.execute("DELETE FROM users")
        out["données_détruites"] = B.get_connection(uid, "gh") is None
        B.close()
        t0 = time.time()
        for ext in ("-wal", "-shm"):
            try: os.remove(cfg["sqlite_path"] + ext)
            except FileNotFoundError: pass
        shutil.copy("/tmp/area_poc.backup", cfg["sqlite_path"])
        out["ms_restauration"] = round((time.time() - t0) * 1000)
        B2 = mod(bk).Backend(cfg)
        blob = B2.get_connection(uid, "gh")
        out["jeton_relu_après_restauration"] = blob is not None and decrypt_token(blob) == SECRET
        out["workflow_relu_après_restauration"] = B2.get_workflow(wid) == build_workflow(6)
        B2.close()
        ok = out["données_détruites"] and out["jeton_relu_après_restauration"] and out["workflow_relu_après_restauration"]
        return ok, out
    return None, {"note": "mongodump / mongorestore : non testé ici"}


@scenario("S9", "Suppression d'un compte : plus aucune donnée liée (jetons compris)", "SEC-GDPR")
def s9(bk, B, cfg):
    uid = B.create_user("d@x.fr", "duser")
    B.link_identity(uid, "google", "sub-del")
    B.put_connection(uid, "gh", encrypt_token(SECRET))
    wid = B.save_workflow(uid, "wf", build_workflow(6))
    B.insert_runs(wid, [("ok", 1)] * 5)
    before = B.orphan_counts(uid)
    B.delete_user(uid)
    after = B.orphan_counts(uid)
    return all(v == 0 for v in after.values()), {"avant": before, "après": after,
            "mécanisme": "ON DELETE CASCADE (clés étrangères)" if bk != "mongo" else "suppression applicative collection par collection"}


@scenario("S10", "Persistance après redémarrage du moteur", "E1")
def s10(bk, B, cfg):
    uid = B.create_user("p@x.fr", "puser")
    wid = B.save_workflow(uid, "wf", build_workflow(6))
    B.put_connection(uid, "gh", encrypt_token(SECRET))
    B.close()
    out = {}
    if bk == "postgres":
        if not cfg.get("pg_restart_cmd"):
            return None, {"note": "PG_RESTART_CMD non défini : redémarrage non testé"}
        t0 = time.time()
        r = subprocess.run(shlex.split(cfg["pg_restart_cmd"]), capture_output=True, text=True)
        out["secondes_redémarrage"] = round(time.time() - t0, 1)
        out["code_retour"] = r.returncode
    B2 = mod(bk).Backend(cfg)
    ok = B2.get_workflow(wid) == build_workflow(6) and decrypt_token(B2.get_connection(uid, "gh")) == SECRET
    B2.close()
    out["données_relues_après_redémarrage"] = ok
    return ok, out


def main():
    bk = sys.argv[1]
    m = mod(bk)
    results = {"backend": bk, "date": time.strftime("%Y-%m-%d %H:%M:%S"), "scenarios": []}
    try:
        if bk == "postgres":
            import psycopg
            v = psycopg.connect(m.admin_dsn(CFG, "area_poc") if False else m.admin_dsn(CFG)).execute("select version()").fetchone()[0]
            results["version"] = (v.decode() if isinstance(v, bytes) else v).split(",")[0]
        elif bk == "sqlite":
            import sqlite3
            results["version"] = "SQLite " + sqlite3.sqlite_version
        else:
            import pymongo
            c = pymongo.MongoClient(CFG["mongo_uri"], serverSelectionTimeoutMS=2000)
            results["version"] = "MongoDB " + c.server_info()["version"]
    except Exception as e:
        results["status"] = "NON EXÉCUTÉ"
        results["raison"] = f"{type(e).__name__}: {str(e)[:160]}"
        print(results["status"], results["raison"])
        json.dump(results, open(os.path.join(HERE, "results", f"{bk}.json"), "w"), indent=2, ensure_ascii=False)
        return
    for sid, title, crit, fn in SCENARIOS:
        m.prepare(CFG)                        # base neuve avant chaque scénario : scénarios indépendants
        B = m.Backend(CFG)
        t0 = time.time()
        try:
            ok, detail = fn(bk, B, CFG)
        except Exception as e:
            import traceback
            ok, detail = False, {"exception": repr(e), "trace": traceback.format_exc()[-600:]}
        try: B.close()
        except Exception: pass
        status = "OK" if ok else ("N/A" if ok is None else "ÉCHEC")
        print(f"[{bk}] {sid} {status:6} {title}")
        results["scenarios"].append({"id": sid, "titre": title, "critères": crit, "statut": status,
                                     "secondes": round(time.time() - t0, 2), "détail": detail})
    json.dump(results, open(os.path.join(HERE, "results", f"{bk}.json"), "w"), indent=2, ensure_ascii=False, default=str)


if __name__ == "__main__":
    main()
