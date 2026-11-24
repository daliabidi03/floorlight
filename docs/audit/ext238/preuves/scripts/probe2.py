"""Deuxième série de sondes (EXT-238) : refus réels, IDOR en lecture, jetons falsifiés, exposition,
en-têtes, CORS, écritures refusées. Aucun jeton n'est écrit ; seuls statuts et en-têtes le sont.

Usage : python3 -I probe2.py <dossier de sortie> <fichier d'identifiants IDOR (clé=valeur)>
"""

import base64
import json
import re
import sys
import uuid
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import probe  # noqa: E402

OUT = Path(sys.argv[1])
IDS = dict(line.split("=", 1) for line in Path(sys.argv[2]).read_text().split() if "=" in line)
results = []


def record(group, label, identity, method, path, result, expected):
    status = result["status"]
    verdict = "OK" if status in expected else "ÉCART"
    results.append({"group": group, "label": label, "identity": identity, "method": method,
                    "path": path, "status": status, "expected": sorted(expected), "verdict": verdict})


def b64(data):
    return base64.urlsafe_b64encode(json.dumps(data, separators=(",", ":")).encode()).rstrip(b"=").decode()


def unb64(part):
    return json.loads(base64.urlsafe_b64decode(part + "=" * (-len(part) % 4)))


password = probe.demo_password()
tokens = {role: probe.login(email, password) for role, email in probe.ACCOUNTS.items()}
del password
roles = {}
for line in (OUT.parent / "role-permissions.txt").read_text().splitlines():
    role, permissions = line.split("|")
    roles[role] = {p.strip() for p in permissions.split(",")}
rand = str(uuid.uuid4())

# 1. Refus réels avec des paramètres valides (les 400 / 406 de la matrice GET)
for role in ("INSTRUCTOR", "ANALYST"):
    for path in (f"/api/v1/orders?portfolioId={rand}", f"/api/v1/protections?portfolioId={rand}"):
        record("refus", "ordres sans order:place", role, "GET", path, probe.call("GET", path, tokens[role]), {403})
    path = f"/api/v1/executions/export?portfolioId={rand}"
    record("refus", "export des exécutions", role, "GET", path,
           probe.call("GET", path, tokens[role], headers={"Accept": "text/csv"}), {403})
for role in ("TRADER", "INSTRUCTOR", "ANALYST"):
    for path in ("/api/v1/admin/users/export", "/api/v1/admin/audit-logs/export"):
        record("refus", "export administrateur", role, "GET", path,
               probe.call("GET", path, tokens[role], headers={"Accept": "text/csv"}), {403})

# 2. IDOR en lecture : le trader demande les ressources d'autres comptes
idor = {
    "portefeuille d'un autre": f"/api/v1/portfolios/{IDS['c1_portfolio']}",
    "positions d'un autre": f"/api/v1/portfolios/{IDS['c1_portfolio']}/positions",
    "transactions d'un autre": f"/api/v1/portfolios/{IDS['c1_portfolio']}/transactions",
    "risque d'un autre": f"/api/v1/portfolios/{IDS['admin_portfolio']}/risk",
    "ordres d'un autre portefeuille": f"/api/v1/orders?portfolioId={IDS['c1_portfolio']}",
    "ordre d'un autre": f"/api/v1/orders/{IDS['c1_order']}",
    "exécutions d'un ordre d'un autre": f"/api/v1/orders/{IDS['c1_order']}/executions",
    "export des exécutions d'un autre": f"/api/v1/executions/export?portfolioId={IDS['c1_portfolio']}",
    "backtest d'un autre": f"/api/v1/market/backtests/{IDS['analyst_backtest']}",
    "rapport PDF d'un backtest d'un autre": f"/api/v1/market/backtests/{IDS['analyst_backtest']}/report.pdf",
    "job de marché d'un autre": f"/api/v1/market/jobs/{IDS['c1_job_market']}",
    "run d'agent d'un autre": f"/api/v1/ai/agent-runs/{IDS['admin_agent_run']}",
    "conversation Dali d'un autre": f"/api/v1/dali/conversations/{IDS['other_dali']}",
}
for label, path in idor.items():
    headers = {"Accept": "text/csv"} if "export" in path else ({"Accept": "application/pdf"} if path.endswith(".pdf") else None)
    record("idor", label, "TRADER", "GET", path, probe.call("GET", path, tokens["TRADER"], headers=headers), {403, 404})
path = f"/api/v1/risk-lab/stress-tests/{IDS['analyst_stress']}"
record("idor", "stress test d'un autre (admin)", "ADMIN", "GET", path, probe.call("GET", path, tokens["ADMIN"]), {200, 403, 404})

# 3. Jetons falsifiés
header, payload, signature = tokens["TRADER"].split(".")
claims = unb64(payload)
forged = dict(claims, roles=["ADMIN"], permissions=sorted(roles["ADMIN"]))
variants = {
    "charge modifiée (ADMIN), signature d'origine": f"{header}.{b64(forged)}.{signature}",
    "alg none": f"{b64({'alg': 'none', 'typ': 'JWT'})}.{b64(forged)}.",
    "signature retirée": f"{header}.{payload}.",
    "audience changée": f"{header}.{b64(dict(claims, aud='autre'))}.{signature}",
    "expiré (exp passé), signature d'origine": f"{header}.{b64(dict(claims, exp=1))}.{signature}",
}
(OUT / "claims-names.txt").write_text("revendications du jeton (noms seulement) : " + ", ".join(sorted(claims)) + "\n")
for label, token in variants.items():
    for path in ("/api/v1/admin/users", "/api/v1/market/instruments", "/api/v1/ai/access", "/api/v1/risk-lab/access"):
        record("jeton", label, "FORGED", "GET", path, probe.call("GET", path, token), {401})

# 4. Exposition par l'adresse publique (Nginx → gateway)
exposure = ["/internal/v1/auth/jwks", "/api/v1/internal/v1/auth/jwks", "/api/v1/../internal/v1/auth/jwks",
            "/api/v1/%2e%2e/internal/v1/auth/jwks", "/actuator/health", "/actuator/env", "/actuator/heapdump",
            "/api/v1/actuator/env", "/v3/api-docs", "/swagger-ui.html", "/api/v1/v3/api-docs",
            "/api/v1/market/openapi.json", "/api/v1/market/docs", "/api/v1/ai/openapi.json",
            "/api/v1/risk-lab/openapi.json", "/api/v1/market/internal/v1/executions", "/.env", "/.git/config"]
for path in exposure:
    result = probe.call("GET", path)
    body = result["body"][:300].decode(errors="replace") if isinstance(result["body"], bytes) else ""
    is_spa = "<!doctype html" in body.lower() or "<html" in body.lower()
    results.append({"group": "exposition", "label": "accès anonyme", "identity": "ANONYMOUS", "method": "GET",
                    "path": path, "status": result["status"], "is_spa_page": is_spa,
                    "content_type": result["headers"].get("Content-Type", ""),
                    "verdict": "OK" if result["status"] in (400, 401, 403, 404) or is_spa else "À LIRE"})

# 5. En-têtes de sécurité et CORS
for path in ("/", "/dashboard", "/api/v1/me"):
    result = probe.call("GET", path, tokens["TRADER"] if path.startswith("/api") else None)
    keep = {k: v for k, v in result["headers"].items() if k.lower() in (
        "strict-transport-security", "content-security-policy", "x-content-type-options", "x-frame-options",
        "referrer-policy", "permissions-policy", "cross-origin-opener-policy", "cache-control", "server",
        "x-ratelimit-remaining", "x-ratelimit-burst-capacity", "x-ratelimit-replenish-rate")}
    results.append({"group": "en-têtes", "path": path, "status": result["status"], "headers": keep})
preflight = probe.call("OPTIONS", "/api/v1/me", headers={"Origin": "https://attaquant.example",
                                                         "Access-Control-Request-Method": "GET"})
results.append({"group": "cors", "path": "/api/v1/me (Origin étrangère)", "status": preflight["status"],
                "allow_origin": preflight["headers"].get("Access-Control-Allow-Origin")})
simple = probe.call("GET", "/api/v1/me", tokens["TRADER"], headers={"Origin": "https://attaquant.example"})
results.append({"group": "cors", "path": "/api/v1/me GET (Origin étrangère)", "status": simple["status"],
                "allow_origin": simple["headers"].get("Access-Control-Allow-Origin")})

(OUT / "probe2.json").write_text(json.dumps(results, indent=1, ensure_ascii=False))
print("sondes :", len(results), "; écarts :", sum(1 for r in results if r.get("verdict") == "ÉCART"),
      "; à lire :", sum(1 for r in results if r.get("verdict") == "À LIRE"))
