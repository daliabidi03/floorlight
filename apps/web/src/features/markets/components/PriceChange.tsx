import type { QuoteResponse } from "@/shared/lib/api/generated/core-api";
import { formatPercent } from "@/shared/i18n/format";
import { classNames } from "@/shared/lib/class-names";
import { trendOf } from "@/shared/lib/trend";
import { TrendIcon } from "@/shared/ui/TrendIcon";

/** Variation depuis la clôture précédente : flèche, signe et couleur (jamais la couleur seule). */
export function PriceChange({ quote }: { quote: QuoteResponse }) {
  const ratio = Number(quote.changeRatio);
  return (
    <span
      className={classNames(
        "inline-flex items-center gap-0.5 font-numeric whitespace-nowrap",
        ratio > 0 ? "text-gain-text" : ratio < 0 ? "text-loss-text" : "text-text-muted",
      )}
    >
      <TrendIcon trend={trendOf(ratio)} />
      {formatPercent(ratio, 2)}
    </span>
  );
}
