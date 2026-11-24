"""Recalcul indépendant des chiffres d'un portefeuille à partir des réponses de l'API (EXT-238).

Usage : python3 -I recompute_portfolio.py <dossier fin>
Les formules sont réécrites ici d'après docs/formules.md (F-TRD-02, F-TRD-10, F-TRD-11, F-PRF-02),
sans réutiliser le code de Floorlight. Chaque ligne : grandeur, valeur affichée par l'API, valeur
recalculée, écart.
"""

import json
import sys
from decimal import ROUND_HALF_EVEN, Decimal
from pathlib import Path

folder = Path(sys.argv[1])


def body(name):
    return json.loads((folder / f"{name}.json").read_text())["body"]


portfolio, positions, allocation = body("portfolio"), body("positions"), body("allocation")
performance = body("performance")
D = Decimal
CENT = D("0.01")
rows = []


def compare(label, shown, computed, tolerance=D("0.01")):
    shown_value, computed_value = D(str(shown)), D(str(computed))
    gap = abs(shown_value - computed_value)
    rows.append((label, shown_value, computed_value, "OK" if gap <= tolerance else f"ÉCART {gap}"))


open_positions = [p for p in positions if p["status"] == "OPEN"]
eurusd = next(D(p["lastPrice"]) for p in positions if p["symbol"] == "EURUSD")
invested = D(0)
for p in open_positions:
    quantity, last = D(p["quantity"]), D(p["lastPrice"])
    if p["assetClass"] == "FOREX":
        native_value = quantity * last  # EURUSD : 10 000 EUR valent 10 000 × cours en USD
    else:
        native_value = quantity * last
    rate = eurusd if p["currency"] == "EUR" else D(1)
    value = (native_value * rate).quantize(CENT, ROUND_HALF_EVEN)
    compare(f"valeur {p['symbol']} (q × cours × taux)", p["marketValue"], value, D("0.05"))
    unrealized = D(p["marketValue"]) - D(p["costBasis"])
    compare(f"P&L latent {p['symbol']} (v − C)", p["unrealizedPnl"], unrealized)
    ratio = (unrealized / abs(D(p["costBasis"]))).quantize(D("0.000001"), ROUND_HALF_EVEN)
    compare(f"P&L latent % {p['symbol']} (U / |C|)", p["unrealizedPnlRatio"], ratio, D("0.000001"))
    invested += D(p["marketValue"])

compare("valeur investie Σ v", portfolio["investedValue"], invested)
total = D(portfolio["cash"]) + invested
compare("valeur totale L + I", portfolio["totalValue"], total)
gain = total - D(portfolio["initialCapital"])
compare("gain depuis le début V − K", portfolio["profitSinceStart"], gain)
unrealized_sum = sum(D(p["unrealizedPnl"]) for p in open_positions)
compare("P&L latent du portefeuille Σ U", performance["unrealizedPnl"], unrealized_sum)
realized_sum = sum(D(p["realizedPnl"]) for p in positions)
compare("P&L réalisé Σ positions", performance["realizedPnl"], realized_sum)
compare("réalisé + latent = gain", D(performance["realizedPnl"]) + D(performance["unrealizedPnl"]), gain)

for group in allocation["byAssetClass"]:
    share = (D(group["value"]) / D(allocation["totalValue"])).quantize(D("0.0001"), ROUND_HALF_EVEN)
    compare(f"part {group['key']}", group["share"], share, D("0.0001"))
compare("Σ parts par classe", sum(D(g["share"]) for g in allocation["byAssetClass"]), 1, D("0.0002"))

points = performance["points"]
last = D(points[-1]["value"])
compare("dernier point = valeur totale", last, total)
for item in performance["returns"]:
    if item["isSinceStart"]:
        start = D(portfolio["initialCapital"])
    else:
        start = next(D(p["value"]) for p in points if p["day"] == item["startDay"])
    computed = last / start - 1
    compare(f"rendement {item['period']} (V fin / V début − 1)", D(str(item["portfolioReturn"])),
            computed, D("0.0000001"))

for label, shown, computed, verdict in rows:
    print(f"{label} | {shown} | {computed} | {verdict}")
print("écarts :", sum(1 for row in rows if row[3] != "OK"), "sur", len(rows))
