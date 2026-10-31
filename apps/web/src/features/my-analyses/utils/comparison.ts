import { formatPercent } from "@/shared/i18n/format";
import type {
  BacktestResponse,
  StrategyResultResponse,
} from "@/shared/lib/api/generated/market-engine";

/** Au plus 4 backtests comparés, nommés A à D : une lettre se lit au bout d'une courbe. */
export const MAX_COMPARED_BACKTESTS = 4;
/** Au plus 6 courbes : les 6 couleurs du graphique (docs/02 §3). */
export const MAX_COMPARED_SERIES = 6;
const BACKTEST_LETTERS = ["A", "B", "C", "D"];
const COMPARE_SEPARATOR = ",";
/** Chaque courbe part de 100 : des capitaux différents se comparent. */
const BASE = 100;

/** `?compare=id1,id2` → les backtests à comparer, dans l'ordre de leur choix, sans doublon. */
export function comparedIdsOf(param: string | null): string[] {
  if (param === null || param === "") {
    return [];
  }
  const ids = param.split(COMPARE_SEPARATOR).filter((id) => id !== "");
  return [...new Set(ids)].slice(0, MAX_COMPARED_BACKTESTS);
}

export function compareParamOf(ids: string[]): string {
  return ids.join(COMPARE_SEPARATOR);
}

/** La lettre d'un backtest comparé, selon l'ordre de son choix : A, B, C, D. */
export function letterOf(rank: number): string {
  return BACKTEST_LETTERS[rank] ?? String(rank + 1);
}

/** Une courbe proposée à la comparaison : une stratégie d'un backtest. */
export interface ComparedSeries {
  key: string;
  /** « B · Momentum » : la lettre du backtest, puis la stratégie. */
  label: string;
  backtest: BacktestResponse;
  strategy: StrategyResultResponse;
}

export function seriesCandidates(backtests: BacktestResponse[]): ComparedSeries[] {
  return backtests.flatMap((backtest, rank) =>
    backtest.strategies.map((strategy) => ({
      key: `${backtest.id}/${strategy.key}`,
      label: `${letterOf(rank)} · ${strategy.name}`,
      backtest,
      strategy,
    })),
  );
}

function bestOf(strategies: StrategyResultResponse[]): StrategyResultResponse | undefined {
  return [...strategies].sort(
    (first, second) => second.metrics.totalReturn - first.metrics.totalReturn,
  )[0];
}

/** Au départ : la stratégie au meilleur rendement de chaque backtest. */
export function defaultSeriesKeys(backtests: BacktestResponse[]): string[] {
  return backtests.flatMap((backtest) => {
    const best = bestOf(backtest.strategies);
    return best === undefined ? [] : [`${backtest.id}/${best.key}`];
  });
}

/**
 * Les courbes en base 100 (valeur ÷ capital de départ × 100), sur toutes les séances des
 * backtests comparés : une courbe n'a pas de valeur hors de sa période (null).
 */
export function baseHundredCurves(series: ComparedSeries[]): {
  dates: string[];
  values: (number | null)[][];
} {
  const dates = [
    ...new Set(series.flatMap((item) => item.strategy.equity.map((point) => point.day))),
  ].sort();
  const values = series.map((item) => {
    const capital = Number(item.backtest.initialCapital);
    const byDay = new Map(
      item.strategy.equity.map((point) => [point.day, (Number(point.value) / capital) * BASE]),
    );
    return dates.map((day) => byDay.get(day) ?? null);
  });
  return { dates, values };
}

/** Même devise et même capital : les montants (valeur finale, frais) se comparent. */
export function haveSameBasis(backtests: BacktestResponse[]): boolean {
  const bases = new Set(
    backtests.map((backtest) => `${backtest.currency} ${Number(backtest.initialCapital)}`),
  );
  return bases.size <= 1;
}

export function haveSamePeriod(backtests: BacktestResponse[]): boolean {
  const periods = new Set(backtests.map((backtest) => `${backtest.firstDay} ${backtest.lastDay}`));
  return periods.size <= 1;
}

/** La phrase « À retenir » : la courbe en tête, frais compris. */
export function comparisonTakeaway(series: ComparedSeries[]): string {
  const best = [...series].sort(
    (first, second) => second.strategy.metrics.totalReturn - first.strategy.metrics.totalReturn,
  )[0];
  if (best === undefined) {
    return "";
  }
  return `${best.label} finit en tête : ${formatPercent(best.strategy.metrics.totalReturn)} sur sa période, frais compris.`;
}
