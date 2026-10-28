import type { PortfolioTransactionResponseKind } from "@/shared/lib/api/generated/core-api";

/** Libellé de chaque mouvement du journal des liquidités. */
export const TRANSACTION_KIND_LABELS: Record<PortfolioTransactionResponseKind, string> = {
  INITIAL_CAPITAL: "Capital initial",
  RESET: "Réinitialisation",
  BUY: "Achat",
  SELL: "Vente",
  FEE: "Frais",
};
