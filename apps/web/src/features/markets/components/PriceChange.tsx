import type { QuoteResponse } from "@/shared/lib/api/generated/core-api";
import { formatPercent } from "@/shared/i18n/format";
import { classNames } from "@/shared/lib/class-names";
import { trendOf } from "@/shared/lib/trend";
import { TrendIcon } from "@/shared/ui/TrendIcon";

/** La place du signe, quand la variation est nulle : la largeur ne bouge pas à la cotation suivante. */
const SIGN_PLACE = "\u00a0";

/** Deux décimales de pourcentage : quatre décimales du rapport. */
const SHOWN_RATIO_SCALE = 10_000;

/**
 * Variation depuis la clôture précédente : flèche, signe et couleur (jamais la couleur seule). Le
 * sens suit le chiffre affiché : -0,001 % s'écrit « 0,00 % », sans flèche ni rouge.
 */
export function PriceChange({ quote }: { quote: QuoteResponse }) {
  const ratio = Math.round(Number(quote.changeRatio) * SHOWN_RATIO_SCALE) / SHOWN_RATIO_SCALE;
  return (
    <span
      className={classNames(
        "inline-flex items-center gap-0.5 font-numeric whitespace-nowrap",
        ratio > 0 ? "text-gain-text" : ratio < 0 ? "text-loss-text" : "text-text-muted",
      )}
    >
      <span className="inline-flex w-3.5 justify-center">
        <TrendIcon trend={trendOf(ratio)} />
      </span>
      {ratio === 0 && SIGN_PLACE}
      {formatPercent(ratio, 2)}
    </span>
  );
}
