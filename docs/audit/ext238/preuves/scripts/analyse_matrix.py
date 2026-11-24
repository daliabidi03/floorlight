"""Compare la matrice GET observée sur la plateforme réelle aux permissions attendues (code).

Attendu : core-api d'après @PreAuthorize (java-authz.json) ; services Python d'après role_matrix
(routes-*.json) ; permissions de chaque rôle d'après core.role_permissions (role-permissions.txt).
Refusé = 401 ou 403 ; accordé = tout autre statut (2xx, 400, 404, 422…).
"""

import json
import re
import sys
from collections import Counter
from pathlib import Path

folder = Path(sys.argv[1])
roles = {}
for line in (folder / "role-permissions.txt").read_text().splitlines():
    role, permissions = line.split("|")
    roles[role] = {p.strip() for p in permissions.split(",")}

expected = {}
for row in json.loads((folder / "java-authz.json").read_text()):
    rule = row["rule"].replace("class: ", "")
    perms = re.findall(r"'([a-z_]+:[a-z_]+)'", rule)
    expected[("core-api", row["verb"], row["path"])] = ("perm", set(perms)) if perms else ("rule", rule)
for service in ("market-engine", "ai-service", "risk-lab"):
    for row in json.loads((folder / f"routes-{service}.json").read_text()):
        perms = row["perms"]
        expected[(service, row["verb"], row["path"])] = ("public", None) if perms is None else ("perm", set(perms))

PUBLIC_CORE = ("/api/v1/auth/", "/api/v1/public/", "/api/v1/glossary", "/api/v1/platform/info")
rows = json.loads((folder / "probe" / "get-matrix.json").read_text())
mismatches, statuses, unknown = [], Counter(), set()
for r in rows:
    statuses[r["status"]] += 1
    key = (r["service"], r["verb"], r["path"])
    kind, value = expected.get(key, (None, None))
    if kind is None:
        if r["service"] == "core-api" and r["path"].startswith(PUBLIC_CORE):
            kind, value = "public", None
        else:
            unknown.add(key)
            continue
    denied = r["status"] in (401, 403)
    if r["identity"] == "ANONYMOUS":
        should_deny = kind != "public"
    elif kind == "public":
        should_deny = False
    elif kind == "perm":
        should_deny = bool(value) and not (value & roles[r["identity"]])
    else:  # règle sans permission lisible : connecté suffit, ou règle propre (p. ex. isAuthenticated)
        should_deny = False
    if denied != should_deny:
        mismatches.append((r["identity"], r["status"], key, kind, sorted(value) if isinstance(value, set) else value))

print("statuts :", dict(sorted(statuses.items())))
print("écarts :", len(mismatches))
for item in mismatches:
    print("  ", item)
print("sans attendu connu :", len(unknown))
for key in sorted(unknown):
    print("  ", key)
five = [(r["identity"], r["status"], r["path"]) for r in rows if r["status"] >= 500]
print("réponses 5xx :", len(five))
for item in five:
    print("  ", item)
slow = sorted(rows, key=lambda r: -r["ms"])[:10]
print("10 plus lentes :", [(r["path"], r["identity"], r["status"], r["ms"]) for r in slow])
