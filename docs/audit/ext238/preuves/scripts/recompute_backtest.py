"""Recalcul indépendant des mesures d'un backtest à partir de sa courbe de valeur (F-STR-02, F-RSK-01, 05, 06)."""
import json, math, statistics, sys
from pathlib import Path
b = json.loads(Path(sys.argv[1]).read_text())["body"]
rf = b["riskFreeRate"] or 0.0
capital = float(b["initialCapital"])
for s in b["strategies"]:
    values = [float(p["value"]) for p in s["equity"]]
    returns = [values[i] / values[i - 1] - 1 for i in range(1, len(values))]
    n = len(returns)
    total = values[-1] / capital - 1
    annual = (1 + total) ** (252 / n) - 1
    vol = statistics.stdev(returns) * math.sqrt(252)
    sharpe = (252 * statistics.fmean(returns) - rf) / vol if vol else None
    peak, mdd = values[0], 0.0
    for v in values:
        peak = max(peak, v); mdd = max(mdd, (peak - v) / peak)
    fees = sum(float(t["commission"]) for t in s["trades"])
    costs = sum(float(t["spreadCost"]) + float(t["impactCost"]) for t in s["trades"])
    m = s["metrics"]
    checks = [("rendement total", m["totalReturn"], total), ("rendement annualisé (252/n)", m["annualizedReturn"], annual),
              ("volatilité annualisée", m["annualizedVolatility"], vol), ("Sharpe", m["sharpeRatio"], sharpe),
              ("drawdown maximal", m["maxDrawdown"], mdd), ("frais", float(m["feesPaid"]), fees),
              ("coûts d'exécution (fourchette + impact)", float(m["executionCosts"]), costs),
              ("séances", m["tradingDays"], len(values)), ("ordres", m["tradeCount"], len(s["trades"]))]
    bad = [(label, shown, computed) for label, shown, computed in checks
           if shown is not None and computed is not None and abs(float(shown) - float(computed)) > max(1e-4, 0.002 * abs(float(computed)))]
    print(f"{s['name']}: {len(checks) - len(bad)}/{len(checks)} conformes ; écarts {bad}")
    print("   ", [(label, round(float(computed), 6) if computed is not None else None) for label, _, computed in checks])
