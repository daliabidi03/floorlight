import { useLiveQuote } from "@/features/markets/hooks/useLiveQuotes";
import type { PulseIndexResponse } from "@/shared/lib/api/generated/core-api";
import { classNames } from "@/shared/lib/class-names";
import { trendOf } from "@/shared/lib/trend";
import { formatNumber, formatPercent } from "@/shared/i18n/format";
import { Sparkline } from "@/shared/ui/charts/Sparkline";
import { DataBadge } from "@/shared/ui/DataBadge";
import { TrendIcon } from "@/shared/ui/TrendIcon";

const TONE_TEXT = {
  up: "text-gain-text",
  down: "text-loss-text",
  flat: "text-text-muted",
} as const;

/**
 * Un indice du Pouls des marchés (EXT-243, B.2) : sa valeur en points et sa variation du jour, en
 * direct quand une cotation arrive, l'état de sa place, et ses 20 dernières séances. Le TUNINDEX,
 * sans source réelle autorisée, porte « Simulé » (règle d'or 19).
 */
export function IndexTile({
  index,
  placeState,
}: {
  index: PulseIndexResponse;
  placeState: string | null;
}) {
  const live = useLiveQuote(index.item.symbol);
  const value = live === undefined ? index.item.lastValue : Number(live.quote.price);
  const change = live === undefined ? index.item.changeRatio : Number(live.quote.changeRatio);
  const trend = change === null ? "flat" : trendOf(change);
  const isSimulated = index.item.provider === null;
  return (
    <div className="flex min-w-0 flex-col gap-0.5 bg-surface-2 px-2.5 py-2 @[42rem]:px-3.5">
      {/* L’état de la place passe à la ligne plutôt que de couper le nom de l’indice */}
      <div className="flex flex-wrap items-center justify-between gap-x-2 text-xs text-text-muted">
        <span className="truncate font-medium text-text">{index.item.name}</span>
        {isSimulated ? (
          <DataBadge kind="simulated" isCompact />
        ) : (
          <span className="whitespace-nowrap">{placeState}</span>
        )}
      </div>
      {/* Jamais coupée : la valeur garde sa taille où quatre tuiles tiennent sur une ligne (EXT-243) */}
      <p className="font-numeric text-base leading-tight font-medium text-text @[32rem]:text-lg @[42rem]:text-xl">
        {value === null ? "—" : formatNumber(value)}
        <span className="ml-1 text-xs text-text-muted">pts</span>
      </p>
      <div className="flex items-center justify-between gap-2">
        <span
          className={classNames(
            "inline-flex items-center gap-1 font-numeric text-xs",
            TONE_TEXT[trend],
          )}
        >
          <TrendIcon trend={trend} size={12} />
          {change === null ? "—" : formatPercent(change, 2)}
        </span>
        {/* Sur téléphone, la variation et sa flèche suffisent : la courbe garde sa place dès 640 px */}
        <span className="hidden min-w-0 overflow-hidden sm:block">
          <Sparkline
            values={index.closes.map((close) => close.close)}
            trend={trendOf((index.closes.at(-1)?.close ?? 0) - (index.closes[0]?.close ?? 0))}
            width={88}
            height={24}
            isFilled={false}
          />
        </span>
      </div>
    </div>
  );
}
