import { formatNumber, formatPercent, formatPlainNumber } from "@/shared/i18n/format";
import type { DataKind } from "@/shared/ui/DataBadge";
import type {
  MarketSummaryResponse,
  MoversResponse,
  OverviewItemResponse,
  OverviewPeriod,
} from "@/shared/lib/api/generated/market-engine";

export interface PeriodOption {
  value: OverviewPeriod;
  label: string;
  accessibleName: string;
}

/** Sélecteur 1J, 1S, 1M, 1A, Tout (refonte 2). */
export const PERIOD_OPTIONS: PeriodOption[] = [
  { value: "ONE_DAY", label: "1J", accessibleName: "1 jour" },
  { value: "ONE_WEEK", label: "1S", accessibleName: "1 semaine" },
  { value: "ONE_MONTH", label: "1M", accessibleName: "1 mois" },
  { value: "ONE_YEAR", label: "1A", accessibleName: "1 an" },
  { value: "SINCE_START", label: "Tout", accessibleName: "tout l'historique" },
];

const PERIOD_PHRASES: Record<OverviewPeriod, string> = {
  ONE_DAY: "depuis la clôture de la veille",
  ONE_WEEK: "sur une semaine",
  ONE_MONTH: "sur un mois",
  ONE_YEAR: "sur un an",
  SINCE_START: "depuis le début de l'historique",
};

/** « sur un mois », « depuis la clôture de la veille »… */
export function periodPhrase(period: OverviewPeriod): string {
  return PERIOD_PHRASES[period];
}

/** Deux décimales toujours ; sous 10 (devises, actions de Tunis), jusqu'à 4 quand elles comptent. */
const PRICE_DIGITS = 2;
const SMALL_PRICE_DIGITS = 4;
const SMALL_PRICE = 10;

/** La dernière valeur, sans son unité : « 5 102,35 », « 1,0842 », « 4,52 % » pour un taux. */
export function formatOverviewValue(item: OverviewItemResponse): string {
  if (item.lastValue === null) {
    return "—";
  }
  if (item.kind === "RATE") {
    return `${formatNumber(item.lastValue, 2)} %`;
  }
  // Les zéros de fin sont retirés (9,7800 → 9,78) : une colonne garde le même nombre de décimales
  // sans perdre de précision (1,0842 reste 1,0842) — critique de design, passe 3
  return Math.abs(item.lastValue) < SMALL_PRICE
    ? formatNumber(item.lastValue, PRICE_DIGITS, SMALL_PRICE_DIGITS)
    : formatNumber(item.lastValue, PRICE_DIGITS);
}

/** L'unité écrite après la valeur : la devise ; rien pour un taux (déjà en %). */
export function unitOf(item: OverviewItemResponse): string {
  return item.kind === "RATE" ? "" : item.unit;
}

/** L'écart d'un taux en points (« +0,05 pt ») ; aucun pour un instrument (variation en %). */
export function rateChangeText(item: OverviewItemResponse): string | undefined {
  if (item.kind !== "RATE" || item.change === null) {
    return undefined;
  }
  const sign = item.change > 0 ? "+" : "";
  return `${sign}${formatNumber(item.change, 2)} pt`;
}

/** La mesure qui classe une carte : activité ou volatilité, en mots courts. */
export function rankingMeasure(
  item: OverviewItemResponse,
  ranking: "MOST_ACTIVE" | "MOST_VOLATILE",
  period: OverviewPeriod,
): string | null {
  if (ranking === "MOST_ACTIVE") {
    return item.relativeVolume === null
      ? null
      : `Activité × ${formatPlainNumber(item.relativeVolume, 1)} de l'habitude`;
  }
  if (item.volatility === null) {
    return null;
  }
  return period === "ONE_DAY"
    ? `Amplitude du jour ${formatPercent(item.volatility, 1).replace("+", "")}`
    : `Volatilité ${formatPercent(item.volatility, 0).replace("+", "")} par an`;
}

/** Ce qui est écrit à la place des chiffres réservés aux inscrits. */
export function restrictedReason(item: OverviewItemResponse): string {
  const provider = item.providerName ?? "son fournisseur";
  return `Réservé aux inscrits : les conditions de ${provider} ne permettent pas d'afficher ce cours à un visiteur.`;
}

/**
 * « À retenir » du résumé : combien d'indices montent sur la période, et le plus fort mouvement.
 * Calculé sur les seuls indices affichés ; rien d'inventé s'il n'y en a aucun.
 */
export function summaryTakeaway(summary: MarketSummaryResponse): string {
  const measured = summary.indices.filter((item) => item.changeRatio !== null);
  if (measured.length === 0) {
    return "Aucun indice n'est encore mesuré sur cette période.";
  }
  const rising = measured.filter((item) => (item.changeRatio ?? 0) > 0).length;
  const strongest = measured.reduce((best, item) =>
    Math.abs(item.changeRatio ?? 0) > Math.abs(best.changeRatio ?? 0) ? item : best,
  );
  const verb = (strongest.changeRatio ?? 0) >= 0 ? "monte" : "baisse";
  return `${periodPhrase(summary.period).charAt(0).toUpperCase()}${periodPhrase(summary.period).slice(1)}, ${String(rising)} indice${rising > 1 ? "s" : ""} sur ${String(measured.length)} ${rising > 1 ? "montent" : "monte"} ; le plus fort mouvement : ${strongest.name}, qui ${verb} de ${formatPercent(Math.abs(strongest.changeRatio ?? 0), 2).replace("+", "")}.`;
}

/** « À retenir » d'un marché : l'écart entre la plus forte hausse et la plus forte baisse. */
export function moversTakeaway(movers: MoversResponse): string {
  const best = movers.gainers[0];
  const worst = movers.losers[0];
  if (best === undefined && worst === undefined) {
    return `Aucun instrument ne bouge ${periodPhrase(movers.period)} dans cette sélection.`;
  }
  const parts = [
    best === undefined
      ? null
      : `${best.name} mène la hausse (${formatPercent(best.changeRatio ?? 0, 2)})`,
    worst === undefined
      ? null
      : `${worst.name} la baisse (${formatPercent(worst.changeRatio ?? 0, 2)})`,
  ].filter((part) => part !== null);
  return `${periodPhrase(movers.period).charAt(0).toUpperCase()}${periodPhrase(movers.period).slice(1)}, ${parts.join(", ")}, sur ${String(movers.measured)} instruments classés.`;
}

/** Axe horizontal du grand graphique : l'heure sur un jour, le jour sinon. */
export function axisLabelOf(period: OverviewPeriod): (at: string) => string {
  return (at: string) => {
    const date = new Date(at);
    if (period === "ONE_DAY") {
      return new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" }).format(date);
    }
    if (period === "ONE_WEEK" || period === "ONE_MONTH") {
      return new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit" }).format(date);
    }
    return new Intl.DateTimeFormat("fr-FR", { month: "2-digit", year: "2-digit" }).format(date);
  };
}

/** L'instant d'un point dans l'infobulle : avec l'heure en intrajournalier, le jour sinon. */
export function pointLabelOf(period: OverviewPeriod): (at: string) => string {
  return (at: string) => {
    const date = new Date(at);
    if (period === "ONE_DAY" || period === "ONE_WEEK") {
      return new Intl.DateTimeFormat("fr-FR", {
        weekday: "long",
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      }).format(date);
    }
    return new Intl.DateTimeFormat("fr-FR", {
      weekday: "long",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      timeZone: "UTC",
    }).format(date);
  };
}

/**
 * Ce que vaut un chiffre du résumé (règle d'or 6) : simulé, calculé sur une courbe officielle, réel
 * différé d'un fournisseur, ou taux officiel ; « Synthétique » en plus si son historique l'est.
 */
export function dataKindsOf(item: OverviewItemResponse): DataKind[] {
  const kind: DataKind =
    item.kind === "RATE"
      ? "official"
      : item.provider === null
        ? "simulated"
        : item.provider === "OFFICIAL_CURVE"
          ? "computed"
          : "real-delayed";
  return item.hasSyntheticHistory ? [kind, "synthetic"] : [kind];
}

/**
 * La nature commune de tous les chiffres d'une liste, ou `null` s'ils diffèrent : un seul badge
 * écrit pour toute la liste plutôt qu'une icône par ligne (critique de design, passe 3).
 */
export function sharedDataKinds(items: OverviewItemResponse[]): DataKind[] | null {
  const keys = new Set(items.map((item) => dataKindsOf(item).join("+")));
  const [first] = items;
  return keys.size === 1 && first !== undefined ? dataKindsOf(first) : null;
}
