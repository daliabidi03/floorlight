import type { PortfolioResponse } from "@/shared/lib/api/generated/core-api";

const PREFIX = "Ce portefeuille de concours ne se trade que pendant le concours : ";

/** Pourquoi aucun ordre ne part de ce portefeuille, avec les mots du serveur ; nul s'il est ouvert. */
export function closedWindowReason(
  portfolio: Pick<PortfolioResponse, "tradingOpensAt" | "tradingClosesAt">,
  now: number,
): string | null {
  const { tradingOpensAt, tradingClosesAt } = portfolio;
  if (tradingOpensAt != null && now < Date.parse(tradingOpensAt)) {
    return `${PREFIX}il n'a pas encore commencé.`;
  }
  if (tradingClosesAt != null && now >= Date.parse(tradingClosesAt)) {
    return `${PREFIX}il est terminé.`;
  }
  return null;
}
