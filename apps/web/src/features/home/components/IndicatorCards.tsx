import type { OverviewItemResponse } from "@/shared/lib/api/generated/market-engine";
import { classNames } from "@/shared/lib/class-names";
import { trendOf } from "@/shared/lib/trend";
import { ChangeValue } from "@/shared/ui/ChangeValue";
import { Sparkline } from "@/shared/ui/charts/Sparkline";

import { formatOverviewValue, rateChangeText, unitOf } from "../utils/overview";
import { RestrictedValue } from "./RestrictedValue";

/**
 * Rangée de cartes sous le grand graphique : le dinar, l'euro, l'or, le pétrole et les taux à
 * 10 ans, chacun avec sa courbe miniature. Choisir une carte la montre en grand.
 */
export function IndicatorCards({
  items,
  selected,
  onSelect,
}: {
  items: OverviewItemResponse[];
  selected: string | null;
  onSelect: (symbol: string) => void;
}) {
  return (
    <ul
      aria-label="Devises, matières premières et taux"
      className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6"
    >
      {items.map((item) => {
        const isChoosable = !item.isRestricted && item.lastValue !== null;
        return (
          <li key={item.symbol}>
            <button
              type="button"
              disabled={!isChoosable}
              aria-pressed={isChoosable ? item.symbol === selected : undefined}
              onClick={() => {
                onSelect(item.symbol);
              }}
              className={classNames(
                "flex h-full w-full flex-col gap-2 rounded-card border bg-surface-1 p-4 text-left transition-colors duration-[var(--duration-fast)] motion-reduce:transition-none",
                item.symbol === selected ? "border-accent" : "border-border",
                isChoosable && "hover:border-text-muted",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-default",
              )}
            >
              <span className="flex items-center justify-between gap-2">
                <span className="truncate text-sm font-medium">{item.name}</span>
                <span className="font-numeric text-[11px] text-text-muted">{item.symbol}</span>
              </span>
              {item.isRestricted ? (
                <RestrictedValue item={item} isCompact />
              ) : (
                <>
                  <span className="font-numeric text-lg tabular-nums">
                    {formatOverviewValue(item)}
                    <span className="ml-1 text-[11px] text-text-muted">{unitOf(item)}</span>
                  </span>
                  <span className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                    <ChangeValue
                      ratio={item.changeRatio}
                      text={rateChangeText(item)}
                      direction={item.change ?? 0}
                      className="text-xs"
                    />
                    <Sparkline
                      values={item.points.map((point) => point.value)}
                      trend={trendOf(item.change ?? 0)}
                      width={72}
                      height={24}
                    />
                  </span>
                </>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
