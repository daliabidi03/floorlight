import { ArrowDown, ArrowUp, Minus } from "lucide-react";

import { formatAmount } from "@/shared/i18n/currencies";
import { formatPercent } from "@/shared/i18n/format";
import type { PortfolioResponse } from "@/shared/lib/api/generated/core-api";
import { classNames } from "@/shared/lib/class-names";

import { profitRatio } from "../utils/performance";

/**
 * Gain depuis le début, en montant et en pourcentage du capital initial : flèche, signe et couleur
 * (la couleur n'est jamais le seul signal, docs/02 §6).
 */
export function ProfitLine({ portfolio }: { portfolio: PortfolioResponse }) {
  const profit = Number(portfolio.profitSinceStart);
  const direction = profit > 0 ? "up" : profit < 0 ? "down" : "flat";
  const Icon = direction === "up" ? ArrowUp : direction === "down" ? ArrowDown : Minus;
  const amount = formatAmount(portfolio.profitSinceStart, portfolio.referenceCurrency);
  return (
    <p
      className={classNames(
        "mt-1 flex flex-wrap items-center gap-1 text-sm",
        direction === "up" && "text-gain-text",
        direction === "down" && "text-loss-text",
        direction === "flat" && "text-text-muted",
      )}
    >
      <Icon size={16} aria-hidden="true" />
      <span className="font-numeric">
        {direction === "up" ? `+${amount}` : amount} ({formatPercent(profitRatio(portfolio))})
      </span>
      <span className="text-text-muted">depuis le début</span>
    </p>
  );
}
