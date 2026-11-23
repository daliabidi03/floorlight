import { formatNumber, formatPercent, formatRate } from "@/shared/i18n/format";
import type {
  BacktestPerformanceResponse,
  StrategyResultResponse,
} from "@/shared/lib/api/generated/market-engine";
import type { Column } from "@/shared/ui/charts/ColumnChart";

/**
 * Les mesures du journal des ordres et de la courbe (EXT-237, fiches F-STR-10, F-STR-13, F-STR-14),
 * écrites pour l'écran. Rien n'est calculé ici : chaque nombre vient du moteur de backtest ; un
 * backtest calculé avant ces mesures le dit, au lieu d'afficher 0.
 */
export const NOT_COMPUTED = "Non calculé pour ce backtest";
const NO_VALUE = "—";
const MONTHS = [
  "janvier",
  "février",
  "mars",
  "avril",
  "mai",
  "juin",
  "juillet",
  "août",
  "septembre",
  "octobre",
  "novembre",
  "décembre",
];

export interface WinRateFigure {
  /** « 45,5 % », « — » sans position refermée, ou « Non calculé » pour un ancien backtest. */
  value: string;
  /** Ce que le nombre compte, en clair. */
  note: string;
}

export function winRateFigure(strategy: StrategyResultResponse): WinRateFigure {
  const positions = strategy.performance?.positions;
  if (positions === undefined) {
    return { value: "Non calculé", note: "Backtest calculé avant cette mesure" };
  }
  if (positions.winRate === null) {
    return {
      value: NO_VALUE,
      note: positions.hasOpenPosition
        ? "Aucune position refermée : elle reste ouverte"
        : "Aucune position refermée",
    };
  }
  return {
    value: formatRate(positions.winRate, 1),
    note: `${String(positions.winningPositions)} gagnantes sur ${String(positions.closedPositions)} refermées`,
  };
}

/** « 03/2024 » → « mars 2024 ». */
export function monthTitle(month: string): string {
  const [year, number] = month.split("-");
  return `${MONTHS[Number(number) - 1] ?? month} ${year ?? ""}`.trim();
}

/** Une colonne par mois, signée ; l'axe ne garde que le mois et l'année courte (« 03/24 »). */
export function monthlyColumns(performance: BacktestPerformanceResponse): Column[] {
  return performance.monthlyReturns.map((month) => ({
    key: month.month,
    axisLabel: `${month.month.slice(5, 7)}/${month.month.slice(2, 4)}`,
    title: monthTitle(month.month),
    value: month.simpleReturn,
  }));
}

export interface MonthsBalance {
  positive: number;
  negative: number;
  best: { month: string; value: number } | null;
  worst: { month: string; value: number } | null;
}

/** Combien de mois en hausse, en baisse, et les deux extrêmes : lus dans la liste du moteur. */
export function monthsBalance(performance: BacktestPerformanceResponse): MonthsBalance {
  const months = performance.monthlyReturns;
  const sorted = [...months].sort((left, right) => right.simpleReturn - left.simpleReturn);
  const first = sorted[0];
  const last = sorted.at(-1);
  return {
    positive: months.filter((month) => month.simpleReturn > 0).length,
    negative: months.filter((month) => month.simpleReturn < 0).length,
    best: first === undefined ? null : { month: first.month, value: first.simpleReturn },
    worst: last === undefined ? null : { month: last.month, value: last.simpleReturn },
  };
}

/** La série de drawdown du moteur, tracée sous zéro : une baisse de 12 % se lit -12 %. */
export function underwaterValues(performance: BacktestPerformanceResponse): number[] {
  return performance.drawdown.map((depth) => (depth === 0 ? 0 : -depth));
}

/** « 1,63 » ; non défini sans position perdante : il n'est jamais remplacé par un grand nombre. */
export function profitFactorText(profitFactor: number | null): string {
  return profitFactor === null ? NO_VALUE : formatNumber(profitFactor, 2);
}

/** « 26 mois en hausse, 21 en baisse ; le meilleur : février 2026 (+9,0 %), le pire : mai 2023 (−7,0 %). » */
export function monthsTakeaway(balance: MonthsBalance): string {
  const count = `${String(balance.positive)} mois en hausse, ${String(balance.negative)} en baisse`;
  if (balance.best === null || balance.worst === null) {
    return `${count}.`;
  }
  return (
    `${count} ; le meilleur : ${monthTitle(balance.best.month)} (${formatPercent(balance.best.value)}), ` +
    `le pire : ${monthTitle(balance.worst.month)} (${formatPercent(balance.worst.value)}).`
  );
}
