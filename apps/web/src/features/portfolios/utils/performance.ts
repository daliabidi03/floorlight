import type { PortfolioResponse } from "@/shared/lib/api/generated/core-api";

/**
 * Gain depuis le début en part du capital initial (docs/formules.md, F-TRD-02) :
 * (valeur totale − capital initial) / capital initial. Sert à l'affichage seulement.
 */
export function profitRatio(portfolio: PortfolioResponse): number {
  return Number(portfolio.profitSinceStart) / Number(portfolio.initialCapital);
}

/** Part des liquidités dans la valeur totale (0 à 1). */
export function cashShare(portfolio: PortfolioResponse): number {
  const total = Number(portfolio.totalValue);
  return total === 0 ? 0 : Number(portfolio.cash) / total;
}
