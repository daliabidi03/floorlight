import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import probe
password = probe.demo_password()
token = probe.login(probe.ACCOUNTS["TRADER"], password)
del password
for label, portfolio in (("autre compte (Concurrent 1)", sys.argv[1]), ("aléatoire", "00000000-0000-4000-8000-000000000000"), ("propre portefeuille", sys.argv[2])):
    result = probe.call("GET", f"/api/v1/executions/export?portfolioId={portfolio}", token, headers={"Accept": "text/csv"})
    lines = result["body"].decode(errors="replace").splitlines()
    header = lines[0].split(";") if lines else []
    symbol_index = next((i for i, h in enumerate(header) if "ymbol" in h or "Symbole" in h or "Instrument" in h), None)
    symbols = sorted({l.split(";")[symbol_index] for l in lines[1:] if symbol_index is not None and l.count(";") >= symbol_index})
    print(label, "| statut", result["status"], "| lignes de données", max(len(lines) - 1, 0), "| symboles", symbols[:10], "| en-tête :", header[:6])
