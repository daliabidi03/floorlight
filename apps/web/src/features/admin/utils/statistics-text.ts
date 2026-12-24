import {
  countOf,
  formatDate,
  formatDayWithWeekday,
  formatNumber,
  formatPercent,
  formatRate,
} from "@/shared/i18n/format";
import type {
  DayActivityResponse,
  ModuleUsageResponseModule,
  PerformanceBucketResponse,
  StatisticsResponse,
} from "@/shared/lib/api/generated/core-api";

const COUNT_DIGITS = 0;
const DAY_MONTH_LENGTH = 5;

/** Les modules de la plateforme, tels que le journal d'audit les range (ADM-11). */
export const MODULE_LABELS: Record<ModuleUsageResponseModule, string> = {
  ACCOUNTS: "Comptes et connexions",
  TRADING: "Trading",
  PORTFOLIOS: "Portefeuilles",
  RISK: "Risque",
  MARKET_DATA: "Marchés et simulation",
  ARTIFICIAL_INTELLIGENCE: "IA des marchés",
  ADMINISTRATION: "Administration",
  ARENA: "Arène",
  ACADEMY: "Académie (contenus)",
  OTHER: "Autres",
};

/** « 2026-10-29 » → « 29/10 » : l'étiquette courte de l'axe. */
export function dayAxisLabel(day: string): string {
  return formatDate(day).slice(0, DAY_MONTH_LENGTH);
}

export function count(value: number): string {
  return formatNumber(value, COUNT_DIGITS);
}

/** Une tranche de rendement : « moins de -20 % », « de -5 % à 0 % », « 20 % et plus ». */
export function bucketLabel(bucket: PerformanceBucketResponse): string {
  const bound = (ratio: string) => formatPercent(ratio, 0);
  if (bucket.from === null && bucket.to !== null) {
    return `moins de ${bound(bucket.to)}`;
  }
  if (bucket.to === null && bucket.from !== null) {
    return `${bound(bucket.from)} et plus`;
  }
  return `de ${bound(bucket.from ?? "0")} à ${bound(bucket.to ?? "0")}`;
}

/** Les ordres qui n'ont pas abouti : refusés, annulés, expirés (pour l'infobulle et le tableau). */
export function orderDetails(day: DayActivityResponse): string[] {
  return [
    `dont ${count(day.ordersFilled)} exécutés`,
    `${count(day.ordersPending + day.ordersPartiallyFilled)} en attente`,
    `${count(day.ordersExpired)} expirés, ${count(day.ordersCancelled)} annulés, ${count(day.ordersRejected)} refusés`,
  ];
}

/**
 * « À retenir » des ordres : combien, quelle part exécutée, le jour le plus chargé. Rien pour une
 * période sans ordre : la carte le dit une fois, par sa ligne vide (EXT-242).
 */
export function ordersTakeaway(days: DayActivityResponse[]): string | undefined {
  const placed = days.reduce((sum, day) => sum + day.ordersPlaced, 0);
  if (placed === 0) {
    return undefined;
  }
  const filled = days.reduce((sum, day) => sum + day.ordersFilled, 0);
  const busiest = days.reduce((best, day) => (day.ordersPlaced > best.ordersPlaced ? day : best));
  return `${countOf(placed, "ordre passé", "ordres passés")} sur la période, dont ${formatRate(filled / placed, 0)} exécutés ; le jour le plus chargé : ${formatDayWithWeekday(busiest.day)}, avec ${countOf(busiest.ordersPlaced, "ordre", "ordres")}.`;
}

/**
 * « À retenir » des clients actifs : la moyenne des jours où quelqu'un est venu, et le record. Rien
 * pour une période sans client actif : la carte le dit par sa ligne vide (EXT-242).
 */
export function activeClientsTakeaway(days: DayActivityResponse[]): string | undefined {
  const activeDays = days.filter((day) => day.activeClients > 0);
  if (activeDays.length === 0) {
    return undefined;
  }
  const average = activeDays.reduce((sum, day) => sum + day.activeClients, 0) / activeDays.length;
  const busiest = activeDays.reduce((best, day) =>
    day.activeClients > best.activeClients ? day : best,
  );
  return `En moyenne ${countOf(Math.round(average), "client actif", "clients actifs")} les jours d'activité ; au plus ${count(busiest.activeClients)}, le ${formatDayWithWeekday(busiest.day)}.`;
}

/** « À retenir » de la répartition des rendements : combien sous zéro, combien à zéro ou plus. */
export function distributionTakeaway(buckets: PerformanceBucketResponse[]): string {
  const total = buckets.reduce((sum, bucket) => sum + bucket.clients, 0);
  if (total === 0) {
    return "Aucun client n'a encore de portefeuille.";
  }
  const below = buckets
    .filter((bucket) => bucket.to !== null && Number(bucket.to) <= 0)
    .reduce((sum, bucket) => sum + bucket.clients, 0);
  const atLeastZero = total - below;
  return `Sur ${countOf(total, "client qui a", "clients qui ont")} un portefeuille, ${count(atLeastZero)} ${atLeastZero < 2 ? "est" : "sont"} à 0 % ou plus, ${count(below)} en dessous.`;
}

/** Aucun client, aucun ordre, aucun rendement : les mêmes zéros ne se répètent pas de carte en carte. */
export function hasNoActivity(data: StatisticsResponse): boolean {
  return (
    data.activeClients.last30Days === 0 &&
    data.topInstruments.length === 0 &&
    data.days.every((day) => day.ordersPlaced === 0) &&
    data.performance.every((bucket) => bucket.clients === 0)
  );
}
