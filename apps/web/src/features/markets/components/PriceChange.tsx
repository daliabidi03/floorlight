import { ArrowDownRight, ArrowRight, ArrowUpRight } from "lucide-react";

import type { QuoteResponse } from "@/shared/lib/api/generated/core-api";
import { formatPercent } from "@/shared/i18n/format";
import { classNames } from "@/shared/lib/class-names";

/** Variation depuis la clôture précédente : flèche, signe et couleur (jamais la couleur seule). */
export function PriceChange({ quote }: { quote: QuoteResponse }) {
  const ratio = Number(quote.changeRatio);
  const Icon = ratio > 0 ? ArrowUpRight : ratio < 0 ? ArrowDownRight : ArrowRight;
  return (
    <span
      className={classNames(
        "inline-flex items-center gap-0.5 font-numeric whitespace-nowrap",
        ratio > 0 ? "text-gain-text" : ratio < 0 ? "text-loss-text" : "text-text-muted",
      )}
    >
      <Icon size={14} aria-hidden="true" />
      {formatPercent(ratio, 2)}
    </span>
  );
}
