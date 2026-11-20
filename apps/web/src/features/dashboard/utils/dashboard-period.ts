import type { PeriodPerformanceResponsePeriod } from "@/shared/lib/api/generated/core-api";

/** La période du tableau de bord (EXT-201) : la même pour toutes les cases qui en dépendent. */
export type DashboardPeriod = "TODAY" | "1W" | "1M" | "3M" | "6M" | "1Y";

export const DASHBOARD_PERIODS: {
  code: DashboardPeriod;
  label: string;
  name: string;
  days: number;
  /** La période que l'API calcule elle-même ; rien pour 6 mois, lu sur la courbe publiée. */
  api: PeriodPerformanceResponsePeriod | null;
}[] = [
  { code: "TODAY", label: "Aujourd'hui", name: "aujourd'hui", days: 0, api: "ONE_DAY" },
  { code: "1W", label: "1 S", name: "1 semaine", days: 7, api: "ONE_WEEK" },
  { code: "1M", label: "1 M", name: "1 mois", days: 30, api: "ONE_MONTH" },
  { code: "3M", label: "3 M", name: "3 mois", days: 91, api: "THREE_MONTHS" },
  { code: "6M", label: "6 M", name: "6 mois", days: 182, api: null },
  { code: "1Y", label: "1 A", name: "1 an", days: 365, api: "ONE_YEAR" },
];

export const DEFAULT_PERIOD: DashboardPeriod = "1M";
const DAY_MS = 86_400_000;

/** La période demandée par l'adresse (« ?periode=3M ») ; un mois sinon. */
export function periodOf(value: string | null): DashboardPeriod {
  return DASHBOARD_PERIODS.find((period) => period.code === value)?.code ?? DEFAULT_PERIOD;
}

/** Le premier instant compris dans la période : minuit pour « Aujourd'hui », sinon N jours avant. */
export function periodStart(period: DashboardPeriod, now: Date): Date {
  const days = DASHBOARD_PERIODS.find((found) => found.code === period)?.days ?? 0;
  if (days === 0) {
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }
  return new Date(now.getTime() - days * DAY_MS);
}

/** Ce qui s'est passé dans la période, d'après sa date (ISO 8601). */
export function isInPeriod(at: string, period: DashboardPeriod, now: Date): boolean {
  return new Date(at).getTime() >= periodStart(period, now).getTime();
}
