import { formatPercent } from "@/shared/i18n/format";
import type {
  BacktestMetricsResponse,
  BacktestResponse,
} from "@/shared/lib/api/generated/market-engine";
import type { GlossaryCode } from "@/shared/lib/glossary";
import { DataTable } from "@/shared/ui/DataTable";
import { EmptyState } from "@/shared/ui/EmptyState";
import { TermLabel } from "@/shared/ui/TermLabel";

import { drawdown, money, percentOrNone, rateOrNone, ratioOrNone } from "../utils/backtest-format";

/** Le sens où une mesure est meilleure ; aucun pour le nombre de transactions. */
type Better = "higher" | "lower" | null;

interface Measure {
  key: string;
  label: string;
  glossaryCode?: GlossaryCode;
  better: Better;
  /** Valeur comparée (null : non calculable). */
  valueOf: (metrics: BacktestMetricsResponse) => number | null;
  /** Valeur écrite à l'écran. */
  textOf: (metrics: BacktestMetricsResponse, currency: string) => string;
  /** Valeur exportée en CSV, sans mise en forme. */
  csvOf: (metrics: BacktestMetricsResponse) => string;
}

const MEASURES: Measure[] = [
  {
    key: "finalValue",
    label: "Valeur finale",
    glossaryCode: "total-value",
    better: "higher",
    valueOf: (metrics) => Number(metrics.finalValue),
    textOf: (metrics, currency) => money(metrics.finalValue, currency),
    csvOf: (metrics) => metrics.finalValue,
  },
  {
    key: "totalReturn",
    label: "Rendement",
    glossaryCode: "period-return",
    better: "higher",
    valueOf: (metrics) => metrics.totalReturn,
    textOf: (metrics) => formatPercent(metrics.totalReturn),
    csvOf: (metrics) => String(metrics.totalReturn),
  },
  {
    key: "annualizedReturn",
    label: "Rendement annualisé",
    glossaryCode: "annualized-return",
    better: "higher",
    valueOf: (metrics) => metrics.annualizedReturn,
    textOf: (metrics) => percentOrNone(metrics.annualizedReturn),
    csvOf: (metrics) => String(metrics.annualizedReturn ?? ""),
  },
  {
    key: "volatility",
    label: "Volatilité annualisée",
    glossaryCode: "volatility",
    better: "lower",
    valueOf: (metrics) => metrics.annualizedVolatility,
    textOf: (metrics) => rateOrNone(metrics.annualizedVolatility),
    csvOf: (metrics) => String(metrics.annualizedVolatility ?? ""),
  },
  {
    key: "sharpe",
    label: "Ratio de Sharpe",
    glossaryCode: "sharpe-ratio",
    better: "higher",
    valueOf: (metrics) => metrics.sharpeRatio,
    textOf: (metrics) => ratioOrNone(metrics.sharpeRatio),
    csvOf: (metrics) => String(metrics.sharpeRatio ?? ""),
  },
  {
    key: "maxDrawdown",
    label: "Drawdown maximal",
    glossaryCode: "max-drawdown",
    better: "lower",
    valueOf: (metrics) => metrics.maxDrawdown,
    textOf: (metrics) => drawdown(metrics.maxDrawdown),
    csvOf: (metrics) => String(metrics.maxDrawdown),
  },
  {
    key: "trades",
    label: "Transactions",
    better: null,
    valueOf: (metrics) => metrics.tradeCount,
    textOf: (metrics) => String(metrics.tradeCount),
    csvOf: (metrics) => String(metrics.tradeCount),
  },
  {
    key: "fees",
    label: "Frais payés",
    glossaryCode: "brokerage-fee",
    better: "lower",
    valueOf: (metrics) => Number(metrics.feesPaid),
    textOf: (metrics, currency) => money(metrics.feesPaid, currency),
    csvOf: (metrics) => metrics.feesPaid,
  },
  {
    key: "costs",
    label: "Fourchette et impact",
    glossaryCode: "slippage",
    better: "lower",
    valueOf: (metrics) => Number(metrics.executionCosts),
    textOf: (metrics, currency) => money(metrics.executionCosts, currency),
    csvOf: (metrics) => metrics.executionCosts,
  },
];

/** L'indice de la meilleure valeur d'une ligne, ou null (mesure sans sens, égalité, une seule). */
function bestIndex(values: (number | null)[], better: Better): number | null {
  const known = values.flatMap((value, index) => (value === null ? [] : [{ value, index }]));
  if (better === null || known.length < 2) {
    return null;
  }
  const sorted = [...known].sort((first, second) =>
    better === "higher" ? second.value - first.value : first.value - second.value,
  );
  const [first, second] = sorted;
  return first === undefined || first.value === second?.value ? null : first.index;
}

/**
 * Les mesures de chaque stratégie, côte à côte (ANA-05 ; fiches F-STR et F-RSK de
 * docs/formules.md) : une ligne par mesure, une colonne par stratégie, la meilleure valeur de la
 * ligne écrite en gras et dite aux lecteurs d'écran (jamais par la seule couleur). Export CSV.
 */
export function BacktestMetricsTable({ backtest }: { backtest: BacktestResponse }) {
  const strategies = backtest.strategies;
  return (
    <DataTable<Measure>
      caption="Mesures de chaque stratégie"
      rows={MEASURES}
      getRowId={(measure) => measure.key}
      pageSize={MEASURES.length}
      csvFileName={`backtest-${backtest.symbol}-mesures.csv`}
      emptyState={<EmptyState title="Aucune mesure" description="Ce backtest est vide." />}
      columns={[
        {
          key: "measure",
          header: "Mesure",
          render: (measure) =>
            measure.glossaryCode === undefined ? (
              measure.label
            ) : (
              <TermLabel label={measure.label} code={measure.glossaryCode} />
            ),
          csvValue: (measure) => measure.label,
        },
        ...strategies.map((strategy, rank) => ({
          key: strategy.key,
          header: strategy.name,
          isNumeric: true,
          render: (measure: Measure) => {
            const best = bestIndex(
              strategies.map((item) => measure.valueOf(item.metrics)),
              measure.better,
            );
            const text = measure.textOf(strategy.metrics, backtest.currency);
            return best === rank ? (
              <strong className="font-semibold text-text">
                {text}
                <span className="sr-only"> (la meilleure)</span>
              </strong>
            ) : (
              text
            );
          },
          csvValue: (measure: Measure) => measure.csvOf(strategy.metrics),
        })),
      ]}
    />
  );
}
