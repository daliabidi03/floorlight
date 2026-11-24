"""Sondes de l'API réelle pour l'audit EXT-238 (lecture seule, sauf refus attendus).

Usage : python3 probe.py <dossier de sortie>
Le mot de passe des comptes de démonstration est lu dans .env, jamais affiché ; les jetons restent
en mémoire et ne sont jamais écrits. Chaque requête est notée : identité, verbe, chemin, statut, durée.
"""

import base64
import json
import re
import ssl
import sys
import time
import urllib.error
import urllib.request
import uuid
from pathlib import Path

REPO = Path("/Users/medaliabidi/Documents/faculte projet/simulateur-salle-marche")
BASE = "https://localhost:5443"
OUT = Path(sys.argv[1])
OUT.mkdir(parents=True, exist_ok=True)
CONTEXT = ssl.create_default_context()
CONTEXT.check_hostname = False
CONTEXT.verify_mode = ssl.CERT_NONE
ACCOUNTS = {
    "TRADER": "trader@floorlight.test",
    "INSTRUCTOR": "instructeur@floorlight.test",
    "ANALYST": "analyste@floorlight.test",
    "ADMIN": "admin@floorlight.test",
}
PAUSE_SECONDS = 0.12  # environ 8 requêtes par seconde : loin du quota de 20 par seconde


def demo_password() -> str:
    for line in (REPO / ".env").read_text().splitlines():
        if line.startswith("DEMO_ACCOUNTS_PASSWORD="):
            return line.split("=", 1)[1].strip()
    raise SystemExit("DEMO_ACCOUNTS_PASSWORD absent de .env")


def call(method, path, token=None, body=None, headers=None):
    data = None if body is None else json.dumps(body).encode()
    request = urllib.request.Request(BASE + path, data=data, method=method)
    request.add_header("Accept", "application/json")
    if data is not None:
        request.add_header("Content-Type", "application/json")
    if token:
        request.add_header("Authorization", "Bearer " + token)
    for key, value in (headers or {}).items():
        request.add_header(key, value)
    started = time.monotonic()
    try:
        with urllib.request.urlopen(request, context=CONTEXT, timeout=30) as response:
            payload = response.read()
            status, response_headers = response.status, dict(response.headers)
    except urllib.error.HTTPError as error:
        payload = error.read()
        status, response_headers = error.code, dict(error.headers)
    except Exception as error:  # réseau : noté tel quel
        return {"status": -1, "error": type(error).__name__, "ms": 0, "body": b"", "headers": {}}
    time.sleep(PAUSE_SECONDS)
    return {
        "status": status,
        "ms": round((time.monotonic() - started) * 1000),
        "body": payload,
        "headers": response_headers,
    }


def login(email, password):
    result = call("POST", "/api/v1/auth/login", body={"email": email, "password": password})
    if result["status"] != 200:
        raise SystemExit(f"connexion refusée ({result['status']}) pour un compte de démonstration")
    return json.loads(result["body"])["accessToken"]


def fill_path(path):
    values = {"symbol": "AAPL", "mic": "XNAS", "provider": "google", "level": "1", "position": "1",
              "slug": "audit-inexistant", "code": "AUDIT-INEXISTANT", "bank": "AUDIT", "kind": "audit"}

    def replace(match):
        name = match.group(1)
        return values.get(name, str(uuid.uuid4()))

    return re.sub(r"\{(\w+)\}", replace, path)


def main():
    password = demo_password()
    tokens = {role: login(email, password) for role, email in ACCOUNTS.items()}
    del password
    (OUT / "logins.txt").write_text("connexions : " + ", ".join(sorted(tokens)) + "\n")

    operations = []
    for service in ("core-api", "market-engine", "ai-service", "risk-lab"):
        contract = json.loads((REPO / "apps/web/openapi" / f"{service}.json").read_text())
        for path, item in contract["paths"].items():
            for verb in item:
                if verb in ("get", "post", "put", "patch", "delete") and not path.startswith("/internal"):
                    content = json.dumps(item[verb].get("responses", {}))
                    is_stream = "text/event-stream" in content
                    operations.append((service, verb.upper(), path, is_stream))
    (OUT / "operations.json").write_text(json.dumps(operations, indent=0))

    rows = []
    identities = [("ANONYMOUS", None)] + list(tokens.items())
    for service, verb, path, is_stream in operations:
        if verb != "GET" or is_stream:
            continue
        concrete = fill_path(path)
        for identity, token in identities:
            result = call("GET", concrete, token)
            rows.append({"service": service, "verb": verb, "path": path, "identity": identity,
                         "status": result["status"], "ms": result["ms"]})
    (OUT / "get-matrix.json").write_text(json.dumps(rows, indent=0))
    print("GET :", len(rows), "requêtes ;", sum(1 for r in rows if r["status"] == 429), "réponses 429")
    return tokens


if __name__ == "__main__":
    main()
