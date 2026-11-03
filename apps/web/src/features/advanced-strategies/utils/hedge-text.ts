import type { HedgeEvaluationResponse } from "@/shared/lib/api/generated/market-engine";
import {
  type CurrencyCode,
  formatDate,
  formatMoney,
  formatNumber,
  formatRate,
} from "@/shared/i18n/format";

/** « Vendre 84 BZ » ; un ratio négatif fait acheter. */
export function hedgeUnitsText(result: Pick<HedgeEvaluationResponse, "units" | "hedge">): string {
  const count = formatNumber(Math.abs(result.units), 0);
  if (result.units === 0) {
    return "Rien à vendre";
  }
  return `${result.units > 0 ? "Vendre" : "Acheter"} ${count} ${result.hedge.symbol}`;
}

/** « vendre 84 Pétrole brut Brent (BZ) au cours de 109,87 USD, soit 9 229,08 USD » */
export function hedgeOrderText(
  result: Pick<HedgeEvaluationResponse, "units" | "hedge" | "hedgePrice" | "hedgeNotional">,
  currency: CurrencyCode,
): string {
  const instrument = `${result.hedge.name} (${result.hedge.symbol})`;
  if (result.units === 0) {
    return `ne rien faire : le ratio est trop petit pour une seule unité de ${instrument}`;
  }
  const verb = result.units > 0 ? "vendre" : "acheter";
  return `${verb} ${formatNumber(Math.abs(result.units), 0)} ${instrument} au cours de ${formatMoney(result.hedgePrice, currency)}, soit ${formatMoney(Math.abs(Number(result.hedgeNotional)), currency)}`;
}

/** Phrase « À retenir » de la vérification, calculée sur le résultat. */
export function hedgeTakeaway(
  result: Pick<
    HedgeEvaluationResponse,
    "hedgeDay" | "verificationLastDay" | "varianceReduction" | "unhedged" | "hedged"
  >,
): string {
  const period = `du ${formatDate(result.hedgeDay)} au ${formatDate(result.verificationLastDay)}`;
  const volatilities = `volatilité de ${formatRate(result.unhedged.volatility, 1)} seule, ${formatRate(result.hedged.volatility, 1)} couverte`;
  if (result.varianceReduction < 0) {
    return `Sur la vérification (${period}), la couverture a ajouté du risque au lieu d'en retirer (${volatilities}) : le lien estimé ne s'est pas maintenu.`;
  }
  return `Sur la vérification (${period}), que l'estimation n'avait pas vue, la couverture a retiré ${formatRate(result.varianceReduction, 0)} de la variance (${volatilities}).`;
}
