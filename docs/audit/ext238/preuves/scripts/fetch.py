"""Récupère des réponses de l'API réelle pour un rôle et les enregistre (sans jeton).

Usage : python3 -I fetch.py <dossier> <ROLE> <nom>=<chemin> [<nom>=<chemin> ...]
Chaque réponse est écrite dans <dossier>/<nom>.json, avec son statut, sa durée et l'heure UTC.
"""

import datetime
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import probe  # noqa: E402

folder, role, pairs = Path(sys.argv[1]), sys.argv[2], sys.argv[3:]
folder.mkdir(parents=True, exist_ok=True)
password = probe.demo_password()
token = probe.login(probe.ACCOUNTS[role], password)
del password
for pair in pairs:
    name, path = pair.split("=", 1)
    result = probe.call("GET", path, token)
    try:
        body = json.loads(result["body"])
    except (ValueError, TypeError):
        body = {"raw": result["body"][:2000].decode(errors="replace")}
    record = {
        "path": path,
        "role": role,
        "status": result["status"],
        "ms": result["ms"],
        "fetched_at_utc": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"),
        "body": body,
    }
    (folder / f"{name}.json").write_text(json.dumps(record, indent=1, ensure_ascii=False))
    print(name, result["status"], result["ms"], "ms")
