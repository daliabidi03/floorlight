import type { RegimeResponse } from "@/shared/lib/api/generated/core-api";
import { classNames } from "@/shared/lib/class-names";
import { TrendIcon } from "@/shared/ui/TrendIcon";

import { regimeLabel, regimeTone } from "../../utils/regime-text";

const TONE_CLASSES = {
  up: "border-gain/40 bg-gain/10 text-gain-text",
  down: "border-loss/40 bg-loss/10 text-loss-text",
  flat: "border-border bg-surface-2 text-text-muted",
} as const;

/** Le régime du marché (F-MKT-26) : une pastille, une flèche et son libellé ; jamais la couleur seule. */
export function RegimeBadge({ regime }: { regime: RegimeResponse }) {
  const tone = regimeTone(regime);
  return (
    <span
      className={classNames(
        "inline-flex items-center gap-1.5 rounded-field border px-2 py-0.5 text-xs font-semibold whitespace-nowrap",
        TONE_CLASSES[tone],
      )}
    >
      <TrendIcon trend={tone} size={12} />
      {regimeLabel(regime)}
    </span>
  );
}
