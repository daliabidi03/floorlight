import { formatPercent } from "@/shared/i18n/format";
import type { BacktestMetricsResponse } from "@/shared/lib/api/generated/market-engine";
import { csvDecimal } from "@/shared/lib/csv";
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
  /** Un montant dans la devise du backtest : ne se compare qu'à capital et devise égaux. */
  isAmount: boolean;
  /** Valeur comparée, à la précision affichée (null : non calculable). */
  valueOf: (metrics: BacktestMetricsResponse) => number | null;
  /** Valeur écrite à l'écran. */
  textOf: (metrics: BacktestMetricsResponse, currency: string) => string;
  /** Valeur exportée en CSV : nombre brut, virgule décimale (Excel en français). */
  csvOf: (metrics: BacktestMetricsResponse) => string;
}

/** Décimales affichées : montants au centime, pourcentages au dixième, ratios au centième. */
const CENTS = 2;
const PERCENT_TENTHS = 3;
const RATIO_DIGITS = 2;

/**
 * Une valeur arrondie comme à l'écran : deux valeurs qui s'affichent pareil (9,95 USD et 9,95 USD)
 * sont à égalité, aucune n'est dite meilleure.
 */
function displayed(value: number | null, digits: number): number | null {
  if (value === null) {
    return null;
  }
  const scale = 10 ** digits;
  return Math.round(value * scale) / scale;
}

const MEASURES: Measure[] = [
  {
    key: "finalValue",
    label: "Valeur finale",
    glossaryCode: "total-value",
    better: "higher",
    isAmount: true,
    valueOf: (metrics) => displayed(Number(metrics.finalValue), CENTS),
    textOf: (metrics, currency) => money(metrics.finalValue, currency),
    csvOf: (metrics) => csvDecimal(metrics.finalValue),
  },
  {
    key: "totalReturn",
    label: "Rendement",
    glossaryCode: "period-return",
    better: "higher",
    isAmount: false,
    valueOf: (metrics) => displayed(metrics.totalReturn, PERCENT_TENTHS),
    textOf: (metrics) => formatPercent(metrics.totalReturn),
    csvOf: (metrics) => csvDecimal(metrics.totalReturn),
  },
  {
    key: "annualizedReturn",
    label: "Rendement annualisé",
    glossaryCode: "annualized-return",
    better: "higher",
    isAmount: false,
    valueOf: (metrics) => displayed(metrics.annualizedReturn, PERCENT_TENTHS),
    textOf: (metrics) => percentOrNone(metrics.annualizedReturn),
    csvOf: (metrics) => csvDecimal(metrics.annualizedReturn),
  },
  {
    key: "volatility",
    label: "Volatilité annualisée",
    glossaryCode: "volatility",
    better: "lower",
    isAmount: false,
    valueOf: (metrics) => displayed(metrics.annualizedVolatility, PERCENT_TENTHS),
    textOf: (metrics) => rateOrNone(metrics.annualizedVolatility),
    csvOf: (metrics) => csvDecimal(metrics.annualizedVolatility),
  },
  {
    key: "sharpe",
    label: "Ratio de Sharpe",
    glossaryCode: "sharpe-ratio",
    better: "higher",
    isAmount: false,
    valueOf: (metrics) => displayed(metrics.sharpeRatio, RATIO_DIGITS),
    textOf: (metrics) => ratioOrNone(metrics.sharpeRatio),
    csvOf: (metrics) => csvDecimal(metrics.sharpeRatio),
  },
  {
    key: "maxDrawdown",
    label: "Drawdown maximal",
    glossaryCode: "max-drawdown",
    better: "lower",
    isAmount: false,
    valueOf: (metrics) => displayed(metrics.maxDrawdown, PERCENT_TENTHS),
    textOf: (metrics) => drawdown(metrics.maxDrawdown),
    csvOf: (metrics) => csvDecimal(metrics.maxDrawdown),
  },
  {
    key: "trades",
    label: "Transactions",
    better: null,
    isAmount: false,
    valueOf: (metrics) => metrics.tradeCount,
    textOf: (metrics) => String(metrics.tradeCount),
    csvOf: (metrics) => String(metrics.tradeCount),
  },
  {
    key: "fees",
    label: "Frais payés",
    glossaryCode: "brokerage-fee",
    better: "lower",
    isAmount: true,
    valueOf: (metrics) => displayed(Number(metrics.feesPaid), CENTS),
    textOf: (metrics, currency) => money(metrics.feesPaid, currency),
    csvOf: (metrics) => csvDecimal(metrics.feesPaid),
  },
  {
    key: "costs",
    label: "Fourchette et impact",
    glossaryCode: "slippage",
    better: "lower",
    isAmount: true,
    valueOf: (metrics) => displayed(Number(metrics.executionCosts), CENTS),
    textOf: (metrics, currency) => money(metrics.executionCosts, currency),
    csvOf: (metrics) => csvDecimal(metrics.executionCosts),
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

/** Une colonne du tableau : une stratégie d'un backtest. */
export interface MetricsColumn {
  key: string;
  header: string;
  metrics: BacktestMetricsResponse;
  currency: string;
}

interface MetricsComparisonTableProps {
  caption: string;
  columns: MetricsColumn[];
  csvFileName: string;
  /**
   * Faux quand des backtests de devises ou de capitaux différents sont côte à côte : seules les
   * mesures sans unité monétaire désignent alors une meilleure valeur.
   */
  areAmountsComparable: boolean;
}

/**
 * Les mesures de plusieurs stratégies, côte à côte (ANA-05 ; fiches F-STR et F-RSK de
 * docs/formules.md) : une ligne par mesure, une colonne par stratégie, la meilleure valeur de la
 * ligne écrite en gras et dite aux lecteurs d'écran (jamais par la seule couleur). Export CSV.
 */
export function MetricsComparisonTable({
  caption,
  columns,
  csvFileName,
  areAmountsComparable,
}: MetricsComparisonTableProps) {
  return (
    <DataTable<Measure>
      caption={caption}
      rows={MEASURES}
      getRowId={(measure) => measure.key}
      pageSize={MEASURES.length}
      csvFileName={csvFileName}
      emptyState={<EmptyState title="Aucune mesure" description="Aucune stratégie à comparer." />}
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
        ...columns.map((column, rank) => ({
          key: column.key,
          header: column.header,
          isNumeric: true,
          render: (measure: Measure) => {
            const isComparable = areAmountsComparable || !measure.isAmount;
            const best = isComparable
              ? bestIndex(
                  columns.map((item) => measure.valueOf(item.metrics)),
                  measure.better,
                )
              : null;
            const text = measure.textOf(column.metrics, column.currency);
            return best === rank ? (
              <strong className="font-semibold text-text">
                {text}
                <span className="sr-only"> (la meilleure)</span>
              </strong>
            ) : (
              text
            );
          },
          csvValue: (measure: Measure) => measure.csvOf(column.metrics),
        })),
      ]}
    />
  );
}
