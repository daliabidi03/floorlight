import { formatRate } from "@/shared/i18n/format";
import type { MarginReportResponse, ProductResponse } from "@/shared/lib/api/generated/risk-lab";

import { moneyOf } from "./product-text";

const RATE_DIGITS = 1;

export const SEGMENT_OPTIONS = [
  { value: "AREA", label: "Zone" },
  { value: "FUEL", label: "Carburant" },
  { value: "DRIVER_AGE", label: "Âge du conducteur" },
  { value: "BONUS_MALUS", label: "Bonus-malus" },
  { value: "VEHICLE_AGE", label: "Âge du véhicule" },
  { value: "REGION", label: "Région" },
] as const;

/** Les seuls produits qu'un tarif appris en euros, en automobile, peut évaluer. */
export function priceableProducts(products: ProductResponse[]): ProductResponse[] {
  return products.filter(
    (product) => !product.isArchived && product.branch === "MOTOR" && product.currency === "EUR",
  );
}

/** ST-RES-07 appliqué aux marges : le segment le plus cher, et l'effet de la simulation. */
export function marginTakeaway(report: MarginReportResponse): string {
  const worst = report.segments[0];
  const simulated = moneyOf(report.simulated.margin, report.currency);
  const current = moneyOf(report.current.margin, report.currency);
  const effect =
    report.simulated.margin === report.current.margin
      ? `La marge attendue est de ${current}.`
      : `La simulation fait passer la marge de ${current} à ${simulated}.`;
  if (worst === undefined) {
    return effect;
  }
  return `${effect} Sinistres les plus lourds observés : ${worst.label}, à ${formatRate(worst.current.observedRatio, RATE_DIGITS)} des primes.`;
}

/** L'écart entre le tarif et le réel : un tarif peut promettre 70 % et en observer 90 %. */
export function observedGap(report: MarginReportResponse): string {
  const { lossRatio, observedRatio } = report.current;
  return `Le tarif prévoit ${formatRate(lossRatio, RATE_DIGITS)} de sinistres ; ces contrats en ont connu ${formatRate(observedRatio, RATE_DIGITS)}.`;
}

/** Au-delà de 100 % observés, les primes ne paient plus les sinistres : l'écran le dit. */
export function deficitOf(report: MarginReportResponse): string | null {
  const { observedClaims, premiums } = report.current;
  if (observedClaims <= premiums) {
    return null;
  }
  const loss = moneyOf(observedClaims - premiums, report.currency);
  return `Sur ces contrats, les sinistres ont coûté ${loss} de plus que les primes encaissées.`;
}
