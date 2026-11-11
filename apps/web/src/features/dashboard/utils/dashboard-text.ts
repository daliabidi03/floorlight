import type { ServiceHealthView } from "@/features/admin/hooks/useServicesHealth";
import { newsTakeaway } from "@/features/markets/utils/news";
import { formatAmount, MINOR_UNITS, type ReferenceCurrency } from "@/shared/i18n/currencies";
import { formatDateTime, formatPlainNumber, formatRate } from "@/shared/i18n/format";
import type {
  ExecutionHistoryItemResponse,
  PeriodPerformanceResponse,
  ValuePointResponse,
  PortfolioPerformanceResponse,
  PortfolioResponse,
  PortfolioRiskLightResponse,
  PositionResponse,
} from "@/shared/lib/api/generated/core-api";
import type {
  NewsArticleResponse,
  SessionSummaryResponse,
} from "@/shared/lib/api/generated/market-engine";

/** La variation du jour : la période « 1 jour » de la performance, calculée par le serveur (F-PRF-02). */
export function dayChangeOf(
  performance: PortfolioPerformanceResponse | null,
): PeriodPerformanceResponse | null {
  return performance?.returns.find((period) => period.period === "ONE_DAY") ?? null;
}

/** La variation sur une semaine (période « 1 semaine », F-PRF-02), à côté de la mini-courbe. */
export function weekChangeOf(
  performance: PortfolioPerformanceResponse | null,
): PeriodPerformanceResponse | null {
  return performance?.returns.find((period) => period.period === "ONE_WEEK") ?? null;
}

/**
 * La variation affichée sous la valeur en direct (critique de design, passe 3) : le serveur la
 * calcule sur la valeur de fin de sa courbe, l'en-tête montre la valeur reçue à chaque cours. Les
 * deux dataient de moments différents (« 99 984,66 USD, -14,34 USD » pour un départ à 100 000,00).
 * La valeur de départ (fin de la courbe − variation) est gardée ; la variation part de la valeur en
 * direct. Calcul en unités mineures (centimes) : aucun arrondi binaire sur un montant.
 */
export function liveChangeOf(
  change: PeriodPerformanceResponse,
  points: ValuePointResponse[],
  liveValue: string,
  currency: ReferenceCurrency,
): PeriodPerformanceResponse {
  const last = points.at(-1);
  if (last === undefined) {
    return change;
  }
  const digits = MINOR_UNITS[currency];
  const scale = 10 ** digits;
  const startUnits =
    Math.round(Number(last.value) * scale) - Math.round(Number(change.valueChange) * scale);
  const changeUnits = Math.round(Number(liveValue) * scale) - startUnits;
  return {
    ...change,
    valueChange: (changeUnits / scale).toFixed(digits),
    portfolioReturn: startUnits === 0 ? 0 : changeUnits / startUnits,
  };
}

/** Un montant avec son signe écrit : « +290,00 USD », « -12,40 USD ». */
export function signedAmount(amount: string, currency: ReferenceCurrency): string {
  return `${Number(amount) > 0 ? "+" : ""}${formatAmount(amount, currency)}`;
}

/** « À retenir » du résumé : le gain depuis le début et les liquidités disponibles. */
export function summaryTakeaway(portfolio: PortfolioResponse): string {
  const currency = portfolio.referenceCurrency;
  return `gain depuis le début ${signedAmount(portfolio.profitSinceStart, currency)} ; ${formatAmount(portfolio.cash, currency)} de liquidités pour de nouveaux ordres.`;
}

/** « À retenir » des positions : la plus grosse ligne, et combien sont en gain latent. */
export function positionsTakeaway(
  positions: PositionResponse[],
  currency: ReferenceCurrency,
): string | null {
  const valued = positions.filter((position) => position.marketValue !== null);
  const [largest] = [...valued].sort(
    (first, second) => Number(second.marketValue) - Number(first.marketValue),
  );
  if (largest?.marketValue == null) {
    return null;
  }
  const inGain = positions.filter((position) => Number(position.unrealizedPnl ?? 0) > 0).length;
  return `${largest.symbol} est votre plus grosse position (${formatAmount(largest.marketValue, currency)}) ; ${String(inGain)} position${inGain > 1 ? "s" : ""} sur ${String(positions.length)} en gain latent.`;
}

/** « À retenir » des dernières exécutions : la plus récente, et achats contre ventes. */
export function transactionsTakeaway(
  items: ExecutionHistoryItemResponse[],
  timezone: string,
): string | null {
  const [latest] = items;
  if (latest === undefined) {
    return null;
  }
  const buys = items.filter((item) => item.side === "BUY").length;
  const sells = items.length - buys;
  const side = latest.side === "BUY" ? "achat" : "vente";
  return `dernière exécution : ${side} de ${formatPlainNumber(latest.quantity)} ${latest.symbol} le ${formatDateTime(latest.executedAt, timezone)} ; ${String(buys)} achat${buys > 1 ? "s" : ""} et ${String(sells)} vente${sells > 1 ? "s" : ""} parmi les ${String(items.length)} dernières.`;
}

/** Les positions détenues qu'un titre concerne, dans l'ordre des positions. */
export function heldSymbolsOf(article: NewsArticleResponse, held: string[]): string[] {
  return held.filter((symbol) => article.symbols.includes(symbol));
}

/** « À retenir » des actualités des positions : combien de positions ont des titres récents. */
export function positionNewsTakeaway(
  articles: NewsArticleResponse[],
  held: string[],
  timezone: string,
): string | null {
  const latest = newsTakeaway(articles, timezone);
  if (latest === null) {
    return null;
  }
  const covered = held.filter((symbol) =>
    articles.some((article) => article.symbols.includes(symbol)),
  ).length;
  const verb = covered > 1 ? "ont" : "a";
  return `${String(covered)} de vos ${String(held.length)} positions ${verb} des titres récents ; ${latest}`;
}

/** « À retenir » du feu de risque du portefeuille, selon sa couleur. */
export function riskLightTakeaway(riskLight: PortfolioRiskLightResponse): string {
  const score = `score ${String(riskLight.score)} sur 100`;
  switch (riskLight.light) {
    case "GREEN":
      return `votre portefeuille est loin de ses limites (${score}).`;
    case "ORANGE":
      return `une limite dépasse son seuil d'avertissement ou s'en approche (${score}) : les ordres passent encore.`;
    case "RED":
      return `une limite est à son seuil de blocage ou au-delà (${score}) : un ordre qui l'alourdit sera refusé.`;
  }
}

/** « À retenir » de l'état des services : combien répondent, et lesquels ne répondent pas. */
export function servicesTakeaway(services: ServiceHealthView[]): string | null {
  if (services.some((service) => service.state === "checking")) {
    return null;
  }
  const down = services.filter((service) => service.state !== "up");
  const count = services.length - down.length;
  const answering = `${String(count)} service${count > 1 ? "s" : ""} sur ${String(services.length)} ${count > 1 ? "répondent" : "répond"}`;
  return down.length === 0
    ? `${answering}.`
    : `${answering} ; à vérifier : ${down.map((service) => service.name).join(", ")}.`;
}

/** Variation du jour pour les lecteurs d'écran : « hausse de 2,9 % » ; la flèche est cachée. */
export function spokenChange(ratio: number): string {
  if (ratio === 0) {
    return "stable";
  }
  return `${ratio > 0 ? "hausse" : "baisse"} de ${formatRate(Math.abs(ratio), 1)}`;
}

function counted(count: number, singular: string, plural: string): string {
  // Séparateur des milliers fr-FR : « 1 056 », jamais « 1056 » (CLAUDE.md §3)
  return `${formatPlainNumber(count)} ${count > 1 ? plural : singular}`;
}

/**
 * La séance en lignes courtes (étape C) : « 6 bourses ouvertes sur 21 », « 48 instruments
 * négociables maintenant sur 61 », nombres du moteur ; quand les horaires sont ignorés, il le dit.
 */
export function sessionLines(summary: SessionSummaryResponse): string[] {
  const lines = [
    `${counted(summary.openPlaces, "bourse ouverte", "bourses ouvertes")} sur ${formatPlainNumber(summary.totalPlaces)}`,
    `${counted(summary.tradableNow, "instrument négociable", "instruments négociables")} maintenant sur ${formatPlainNumber(summary.tradableTotal)}`,
  ];
  return summary.isScheduleEnforced
    ? lines
    : [...lines, "horaires de séance ignorés : démonstration"];
}
