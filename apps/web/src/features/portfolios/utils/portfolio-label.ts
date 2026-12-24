import type { PortfolioResponse } from "@/shared/lib/api/generated/core-api";

/**
 * Le nom à montrer : le portefeuille d'un concours s'appelle « Concours : » suivi du titre, qui
 * commence souvent par le même mot. Répété, il coupait la fin du nom dans les listes.
 */
export function portfolioName(name: string): string {
  return name.replace(/^Concours : (?=Concours)/, "");
}

/**
 * Nom d'un portefeuille dans une liste déroulante, où un badge ne tient pas : le portefeuille
 * d'exemple de `task seed` y reste étiqueté « Exemple » (EXT-28), même renommé.
 */
export function portfolioOptionLabel(portfolio: Pick<PortfolioResponse, "name" | "kind">): string {
  const name = portfolioName(portfolio.name);
  return portfolio.kind === "EXAMPLE" ? `${name} · Exemple` : name;
}
