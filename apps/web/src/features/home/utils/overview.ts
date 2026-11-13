import { formatDate, formatNumber } from "@/shared/i18n/format";
import type { DataKind } from "@/shared/ui/DataBadge";
import type { OverviewItemResponse } from "@/shared/lib/api/generated/market-engine";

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
          : item.provider === "BCT"
            ? "official"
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

/**
 * Le jour du chiffre (ADR-034) : « au 12/11/2026 » ; un taux officiel cite aussi sa source. Rien
 * pour un chiffre réservé, qui n'a pas de valeur.
 */
export function valueDayOf(item: OverviewItemResponse): string | null {
  return item.lastDay === null ? null : `au ${formatDate(item.lastDay)}`;
}
