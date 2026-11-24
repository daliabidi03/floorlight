"""Rend le registre (registry.py) en Markdown : docs/audit/ext238/07-issues-registry.md."""

import sys
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from registry import ISSUES  # noqa: E402

ORDER = {"P0": 0, "P1": 1, "P2": 2, "P3": 3}
issues = sorted(ISSUES, key=lambda i: (ORDER[i["priority"]], i["id"]))
count = Counter(i["priority"] for i in issues)
status = Counter(i["status"].split(" ")[0] for i in issues)
lines = [
    "# 07 — Registre des anomalies",
    "",
    "Audit EXT-238 · commit `732163e6` · 24/11/2026. Registre dédupliqué : une ligne par cause, les symptômes",
    "d'une même cause sont regroupés. Statuts : Confirmé (preuve reproductible), Suspecté, Non vérifiable.",
    "",
    f"**{len(issues)} anomalies** : P0 {count['P0']} · P1 {count['P1']} · P2 {count['P2']} · P3 {count['P3']}"
    f" — Confirmées {status['Confirmé']}, Suspectées {status['Suspecté']}.",
    "",
    "## Vue d'ensemble",
    "",
    "| ID | Priorité | Catégorie | Module | Titre | Statut |",
    "|---|---|---|---|---|---|",
]
for i in issues:
    lines.append(f"| {i['id']} | {i['priority']} | {i['category']} | {i['module']} | {i['title']} | {i['status']} |")
lines += ["", "## Fiches", ""]
FIELDS = [
    ("Module", "module"), ("Route", "route"), ("Catégorie", "category"), ("Statut", "status"),
    ("Comportement observé", "observed"), ("Comportement attendu", "expected"), ("Étapes pour reproduire", "steps"),
    ("Impact utilisateur", "impact"), ("Preuve technique", "evidence"), ("Fichiers concernés", "files"),
    ("Recommandation", "reco"), ("Dépendances", "deps"),
]
for i in issues:
    lines += [f"### {i['id']} — {i['title']} ({i['priority']})", ""]
    for label, key in FIELDS:
        lines.append(f"- **{label}** : {i[key]}")
    lines.append("")
Path(sys.argv[1]).write_text("\n".join(lines))
print(len(issues), dict(count))
