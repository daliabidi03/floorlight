"""Écritures refusées (EXT-238) : chaque route d'écriture est appelée seulement par une identité qui
ne doit PAS y avoir droit (visiteur, rôle sans la permission), avec un corps vide « {} » et des
identifiants de chemin aléatoires. Attendu : 401 (visiteur) ou 403 (rôle). Aucune écriture permise
n'est jamais appelée. Exclus : /api/v1/auth/** (quota par adresse IP) et /api/v1/public/**.
"""

import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import probe  # noqa: E402

AUDIT = Path(sys.argv[1])
roles = {}
for line in (AUDIT / "role-permissions.txt").read_text().splitlines():
    role, permissions = line.split("|")
    roles[role] = {p.strip() for p in permissions.split(",")}
expected = {}
for row in json.loads((AUDIT / "java-authz.json").read_text()):
    perms = set(re.findall(r"'([a-z_]+:[a-z_]+)'", row["rule"]))
    expected[("core-api", row["verb"], row["path"])] = perms
for service in ("market-engine", "ai-service", "risk-lab"):
    for row in json.loads((AUDIT / f"routes-{service}.json").read_text()):
        expected[(service, row["verb"], row["path"])] = None if row["perms"] is None else set(row["perms"])

password = probe.demo_password()
tokens = {role: probe.login(email, password) for role, email in probe.ACCOUNTS.items()}
del password
operations = json.loads((AUDIT / "probe" / "operations.json").read_text())
rows = []
for service, verb, path, _ in operations:
    if verb == "GET" or path.startswith(("/api/v1/auth/", "/api/v1/public/", "/api/v1/market/public/")):
        continue
    if path == "/api/v1/me/email-change":
        continue
    perms = expected.get((service, verb, path), "inconnu")
    if perms is None:
        continue  # route publique
    concrete = probe.fill_path(path)
    result = probe.call(verb, concrete, None, body={})
    rows.append({"service": service, "verb": verb, "path": path, "identity": "ANONYMOUS",
                 "status": result["status"], "expected": 401})
    if perms == "inconnu" or not perms:
        continue
    for role, token in tokens.items():
        if perms & roles[role]:
            continue  # écriture permise : jamais appelée
        result = probe.call(verb, concrete, token, body={})
        rows.append({"service": service, "verb": verb, "path": path, "identity": role,
                     "status": result["status"], "expected": 403})
(AUDIT / "probe" / "writes.json").write_text(json.dumps(rows, indent=0))
deviations = [r for r in rows if r["status"] != r["expected"]]
success = [r for r in rows if 200 <= r["status"] < 300]
print("écritures sondées :", len(rows), "; écarts :", len(deviations), "; réponses 2xx :", len(success))
for r in deviations:
    print("  ", r["identity"], r["status"], r["verb"], r["path"])
