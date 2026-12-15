import { formatNumber, formatRate } from "@/shared/i18n/format";
import type {
  PeriodPerformanceResponse,
  PeriodPerformanceResponsePeriod,
  PortfolioPerformanceResponse,
} from "@/shared/lib/api/generated/core-api";

/** Périodes du rendement (UI-05), dans l'ordre d'affichage. */
export const PERIOD_LABELS: Record<PeriodPerformanceResponsePeriod, string> = {
  ONE_DAY: "1 jour",
  ONE_WEEK: "1 semaine",
  ONE_MONTH: "1 mois",
  THREE_MONTHS: "3 mois",
  YEAR_TO_DATE: "Depuis le 1er janvier",
  ONE_YEAR: "1 an",
  FIVE_YEARS: "5 ans",
  SINCE_START: "Depuis l'ouverture",
};

/** Les mêmes périodes en court, pour le choix de la carte compacte (EXT-243, A.2 n° 2). */
export const SHORT_PERIOD_LABELS: Record<PeriodPerformanceResponsePeriod, string> = {
  ONE_DAY: "1 j",
  ONE_WEEK: "1 sem.",
  ONE_MONTH: "1 mois",
  THREE_MONTHS: "3 mois",
  YEAR_TO_DATE: "Année",
  ONE_YEAR: "1 an",
  FIVE_YEARS: "5 ans",
  SINCE_START: "Origine",
};

const PERIOD_ORDER = Object.keys(PERIOD_LABELS) as PeriodPerformanceResponsePeriod[];

/** Rendements triés de la plus courte période à « depuis le début ». */
export function orderedReturns(returns: PeriodPerformanceResponse[]): PeriodPerformanceResponse[] {
  return [...returns].sort(
    (first, second) => PERIOD_ORDER.indexOf(first.period) - PERIOD_ORDER.indexOf(second.period),
  );
}

/**
 * Les rendements à montrer, de la plus courte période à « Depuis l'ouverture ». Une période plus
 * longue que le portefeuille reprend le rendement depuis l'ouverture : elle n'est pas répétée de
 * 1 semaine à 5 ans, une seule ligne « Depuis l'ouverture » la remplace (EXT-242).
 */
export function shownReturns(returns: PeriodPerformanceResponse[]): PeriodPerformanceResponse[] {
  const ordered = orderedReturns(returns);
  const sinceStart =
    ordered.find((result) => result.period === "SINCE_START") ??
    ordered.find((result) => result.isSinceStart);
  const periods = ordered.filter(
    (result) => !result.isSinceStart && result.period !== "SINCE_START",
  );
  return sinceStart === undefined
    ? periods
    : [...periods, { ...sinceStart, period: "SINCE_START" }];
}

/** « +2,9 % » : un rendement avec son signe (CLAUDE.md §3). */
export function signedRate(ratio: number): string {
  const text = formatRate(ratio, 1);
  return ratio > 0 ? `+${text}` : text;
}

/** Points de la courbe pour le graphique : jour « AAAA-MM-JJ », valeur en nombre. */
export function chartPoints(points: { day: string; value: string }[]) {
  return points.map((point) => ({ time: point.day, value: Number(point.value) }));
}

/** Phrase « À retenir » : le portefeuille face à son indice, depuis le début. */
export function performanceTakeaway(performance: PortfolioPerformanceResponse): string | null {
  const sinceStart = performance.returns.find((result) => result.period === "SINCE_START");
  if (sinceStart === undefined) {
    return null;
  }
  const portfolio = signedRate(sinceStart.portfolioReturn);
  if (sinceStart.benchmarkReturn === null) {
    return `depuis le début, votre portefeuille fait ${portfolio} ; l'indice n'a pas de cours sur la période.`;
  }
  // Écart en points de pourcentage
  const gap = (sinceStart.portfolioReturn - sinceStart.benchmarkReturn) * 100;
  const comparison =
    Math.abs(gap) < 0.05
      ? "autant que l'indice"
      : `${formatNumber(Math.abs(gap), 1)} point${Math.abs(gap) >= 2 ? "s" : ""} de ${gap > 0 ? "mieux" : "moins"} que l'indice`;
  return `depuis le début, votre portefeuille fait ${portfolio}, contre ${signedRate(sinceStart.benchmarkReturn)} pour le ${performance.benchmark.name} : ${comparison}.`;
}
