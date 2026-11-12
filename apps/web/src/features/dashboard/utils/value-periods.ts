import type {
  PeriodPerformanceResponse,
  PeriodPerformanceResponsePeriod,
  PortfolioPerformanceResponse,
  ValuePointResponse,
} from "@/shared/lib/api/generated/core-api";

/** Les périodes de la courbe de valeur (EXT-89), dans l'ordre des boutons. */
export const VALUE_PERIODS: {
  code: PeriodPerformanceResponsePeriod;
  short: string;
  name: string;
}[] = [
  { code: "ONE_DAY", short: "1J", name: "1 jour" },
  { code: "ONE_WEEK", short: "1S", name: "1 semaine" },
  { code: "ONE_MONTH", short: "1M", name: "1 mois" },
  { code: "THREE_MONTHS", short: "3M", name: "3 mois" },
  { code: "YEAR_TO_DATE", short: "YTD", name: "Depuis le 1er janvier" },
  { code: "ONE_YEAR", short: "1A", name: "1 an" },
  { code: "FIVE_YEARS", short: "5A", name: "5 ans" },
  { code: "SINCE_START", short: "Tout", name: "Depuis l'ouverture" },
];

/** Un point de la courbe, en nombre : pour dessiner, jamais pour calculer un montant. */
export interface CurvePoint {
  day: string;
  value: number;
}

/** Le rendement d'une période, tel que le serveur l'a calculé (F-PRF-02) ; null s'il manque. */
export function periodReturnOf(
  performance: PortfolioPerformanceResponse,
  period: PeriodPerformanceResponsePeriod,
): PeriodPerformanceResponse | null {
  return performance.returns.find((found) => found.period === period) ?? null;
}

/** Les points de la courbe depuis le jour de départ de la période (inclus). */
export function pointsSince(points: ValuePointResponse[], startDay: string): CurvePoint[] {
  return points
    .filter((point) => point.day >= startDay)
    .map((point) => ({ day: point.day, value: Number(point.value) }));
}

/** Les variations d'un jour à l'autre, pour les barres de gain et de perte (dessin seulement). */
export function dailyMoves(points: ValuePointResponse[], count: number): CurvePoint[] {
  const moves: CurvePoint[] = [];
  for (let index = 1; index < points.length; index += 1) {
    const today = points[index];
    const yesterday = points[index - 1];
    if (today !== undefined && yesterday !== undefined) {
      moves.push({ day: today.day, value: Number(today.value) - Number(yesterday.value) });
    }
  }
  return moves.slice(-count);
}
