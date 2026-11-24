"""Recalcul indépendant du risque du portefeuille d'exemple (F-RSK-01, 02, 03, 05, 06), EXT-238.

Données : réponses de l'API enregistrées par fetch.py (positions, risque, bougies D1). Formules
réécrites d'après docs/formules.md, sans le code de Floorlight. Usage : python3 -I recompute_risk.py fin
"""

import json
import math
import statistics
import sys
from pathlib import Path

folder = Path(sys.argv[1])


def body(name):
    return json.loads((folder / f"{name}.json").read_text())["body"]


positions = [p for p in body("positions") if p["status"] == "OPEN"]
portfolio, risk = body("portfolio"), body("risk")
cash = float(portfolio["cash"])
closes = {}
for symbol in [p["symbol"] for p in positions] + ["EURUSD", "SPX"]:
    candles = body(f"candles_{symbol}")["candles"]
    closes[symbol] = {c["time"][:10]: float(c["close"]) for c in candles}

needed = {p["symbol"] for p in positions} | {"EURUSD", "SPX"}
days = sorted(set.intersection(*(set(closes[s]) for s in needed)))
days = [d for d in days if d <= risk["lastDay"]]


def usd_value(position, day):
    price = closes[position["symbol"]][day]
    rate = closes["EURUSD"][day] if position["currency"] == "EUR" else 1.0
    return price * rate


last = days[-1]
series = []
for day in days:
    total = cash
    for p in positions:
        total += usd_value(p, day) / usd_value(p, last) * float(p["marketValue"])
    series.append((day, total))
window = series[-(risk["observations"] + 1):]
values = [v for _, v in window]
returns = [values[i] / values[i - 1] - 1 for i in range(1, len(values))]
n = len(returns)
mean = statistics.fmean(returns)
sd = statistics.stdev(returns)
annual_vol = sd * math.sqrt(252)
period_return = values[-1] / values[0] - 1
k = max(1, math.ceil(round(n * 0.05, 9)))
ordered = sorted(returns)
var_ratio = -ordered[k - 1]
es_ratio = -sum(ordered[:k]) / k
total_value = float(risk["totalValue"])
z, phi = 1.6448536269514722, 0.10313564037537128
param_var = z * sd - mean
param_es = sd * phi / 0.05 - mean
peak, mdd = values[0], 0.0
for v in values:
    peak = max(peak, v)
    mdd = max(mdd, (peak - v) / peak)
shown = {m["method"]: m for m in risk["losses"]}
rows = [
    ("première et dernière séance", f"{risk['firstDay']} → {risk['lastDay']}", f"{window[0][0]} → {window[-1][0]}"),
    ("nombre de rendements", risk["observations"], n),
    ("rendement de la période", risk["periodReturn"], period_return),
    ("volatilité annualisée", risk["annualizedVolatility"], annual_vol),
    ("VaR historique 95 % 1 j (part)", shown["HISTORICAL"]["valueAtRiskRatio"], var_ratio),
    ("VaR historique (USD)", shown["HISTORICAL"]["valueAtRisk"], round(var_ratio * total_value, 2)),
    ("ES historique 95 % 1 j (part)", shown["HISTORICAL"]["expectedShortfallRatio"], es_ratio),
    ("VaR paramétrique (part)", shown["PARAMETRIC"]["valueAtRiskRatio"], param_var),
    ("ES paramétrique (part)", shown["PARAMETRIC"]["expectedShortfallRatio"], param_es),
    ("drawdown maximal", risk["maxDrawdown"], mdd),
]
for rf_label, rf in (("taux sans risque déduit de l'API", None), ("rf = 0", 0.0)):
    if rf is None:
        # r_f déduit du Sharpe affiché : Sharpe = (252 r̄ − r_f) / σ_an
        rf = 252 * mean - risk["sharpeRatio"] * annual_vol
        rows.append(("r_f implicite (annuel)", "—", rf))
    sharpe = (252 * mean - rf) / annual_vol
    downside = math.sqrt(sum(min(r - rf / 252, 0) ** 2 for r in returns) / n) * math.sqrt(252)
    sortino = (252 * mean - rf) / downside
    rows.append((f"Sharpe ({rf_label})", risk["sharpeRatio"], sharpe))
    rows.append((f"Sortino ({rf_label})", risk["sortinoRatio"], sortino))
for label, shown_value, computed in rows:
    if isinstance(computed, float) and not isinstance(shown_value, str):
        gap = abs(float(shown_value) - computed)
        verdict = "OK" if gap <= max(1e-6, 0.005 * abs(computed)) else f"ÉCART {gap:.6g}"
        print(f"{label} | {shown_value} | {computed:.6f} | {verdict}")
    else:
        print(f"{label} | {shown_value} | {computed} | {'OK' if str(shown_value) == str(computed) else 'à lire'}")
print("séances communes (tous instruments, EURUSD, SPX) :", len(days), "; dernière séance commune avant filtre :",
      sorted(set.intersection(*(set(closes[s]) for s in needed)))[-1])
print("dernières bougies :", {s: max(closes[s]) for s in sorted(needed)})
