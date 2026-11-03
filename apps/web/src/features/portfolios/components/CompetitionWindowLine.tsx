import { Trophy } from "lucide-react";
import { Link } from "react-router";

import { formatDateTime } from "@/shared/i18n/format";
import type { PortfolioResponse } from "@/shared/lib/api/generated/core-api";

/**
 * Un portefeuille de concours (ADR-026 D1) : il ne se trade qu'entre le début et la fin du
 * concours, et ne se réinitialise jamais. Rien pour un portefeuille personnel.
 */
export function CompetitionWindowLine({ portfolio }: { portfolio: PortfolioResponse }) {
  if (
    portfolio.kind !== "COMPETITION" ||
    portfolio.tradingOpensAt === null ||
    portfolio.tradingClosesAt === null
  ) {
    return null;
  }
  return (
    <p className="inline-flex flex-wrap items-center gap-1 text-sm">
      <Trophy size={16} aria-hidden="true" />
      Portefeuille de concours : il se trade du {formatDateTime(portfolio.tradingOpensAt)} au{" "}
      {formatDateTime(portfolio.tradingClosesAt)} et ne se réinitialise pas.{" "}
      <Link to="/arena" className="font-medium text-accent-text underline">
        Voir l'Arène
      </Link>
    </p>
  );
}
