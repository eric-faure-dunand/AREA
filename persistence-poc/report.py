#!/usr/bin/env python3
"""Génère results/RESULTS.md à partir des fichiers results/*.json."""
import json, os, glob
HERE = os.path.dirname(os.path.abspath(__file__))
R = {os.path.basename(f)[:-5]: json.load(open(f)) for f in glob.glob(os.path.join(HERE, "results", "*.json"))}
names = [b for b in ("postgres", "sqlite", "mongo") if b in R]
lines = ["# Résultats observés du PoC de persistance", ""]
for b in names:
    r = R[b]
    lines.append(f"- **{b}** : {r.get('version', r.get('status'))} · exécuté le {r['date']}" +
                 (f" · {r['status']} ({r['raison']})" if r.get("status") else ""))
lines += ["", "## Synthèse par scénario", "", "| Scénario | " + " | ".join(names) + " |", "|---|" + "---|" * len(names)]
ids = []
for b in names:
    for s in R[b].get("scenarios", []):
        if (s["id"], s["titre"]) not in ids:
            ids.append((s["id"], s["titre"]))
for sid, t in ids:
    row = []
    for b in names:
        st = next((s["statut"] for s in R[b].get("scenarios", []) if s["id"] == sid), "NON EXÉCUTÉ")
        row.append(st)
    lines.append(f"| {sid} · {t} | " + " | ".join(row) + " |")
lines += ["", "## Détail brut", ""]
for b in names:
    for s in R[b].get("scenarios", []):
        lines += [f"### {b} · {s['id']} · {s['titre']} ({s['statut']}, {s['secondes']} s)", "", "```json",
                  json.dumps(s["détail"], indent=1, ensure_ascii=False, default=str), "```", ""]
open(os.path.join(HERE, "results", "RESULTS.md"), "w").write("\n".join(lines))
print("results/RESULTS.md écrit")
