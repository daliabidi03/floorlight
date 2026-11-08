import type { PortfolioResponse } from "@/shared/lib/api/generated/core-api";

/**
 * Nom d'un portefeuille dans une liste déroulante, où un badge ne tient pas : le portefeuille
 * d'exemple de `task seed` y reste étiqueté « Exemple » (EXT-28), même renommé.
 */
export function portfolioOptionLabel(portfolio: Pick<PortfolioResponse, "name" | "kind">): string {
  return portfolio.kind === "EXAMPLE" ? `${portfolio.name} · Exemple` : portfolio.name;
}
