import type { BacktestResponse } from "@/shared/lib/api/generated/market-engine";

import { MetricsComparisonTable } from "./MetricsComparisonTable";

/** Les mesures des stratégies d'un backtest : même capital, même devise, tout se compare. */
export function BacktestMetricsTable({ backtest }: { backtest: BacktestResponse }) {
  return (
    <MetricsComparisonTable
      caption="Mesures de chaque stratégie"
      columns={backtest.strategies.map((strategy) => ({
        key: strategy.key,
        header: strategy.name,
        metrics: strategy.metrics,
        currency: backtest.currency,
      }))}
      csvFileName={`backtest-${backtest.symbol}-mesures.csv`}
      areAmountsComparable
    />
  );
}
