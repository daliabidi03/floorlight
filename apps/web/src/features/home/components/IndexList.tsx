import { ChevronRight } from "lucide-react";
import { Link } from "react-router";

import type { OverviewItemResponse } from "@/shared/lib/api/generated/market-engine";
import { classNames } from "@/shared/lib/class-names";
import { ChangeValue } from "@/shared/ui/ChangeValue";
import { Monogram } from "@/shared/ui/Monogram";

import { formatOverviewValue, unitOf } from "../utils/overview";
import { RestrictedValue } from "./RestrictedValue";

/**
 * Les indices majeurs, à droite du grand graphique : choisir une ligne la montre en grand. Une
 * ligne réservée aux inscrits n'est pas choisissable et le dit.
 */
export function IndexList({
  items,
  selected,
  onSelect,
}: {
  items: OverviewItemResponse[];
  selected: string | null;
  onSelect: (symbol: string) => void;
}) {
  return (
    <section
      aria-labelledby="major-indices-title"
      className="flex min-w-0 flex-col rounded-card border border-border bg-surface-1 p-5"
    >
      <h3 id="major-indices-title" className="text-lg">
        Indices majeurs
      </h3>
      <ul className="mt-1 flex flex-col divide-y divide-border">
        {items.map((item) => {
          const isChoosable = !item.isRestricted && item.lastValue !== null;
          const isSelected = item.symbol === selected;
          return (
            <li key={item.symbol}>
              <button
                type="button"
                disabled={!isChoosable}
                aria-pressed={isChoosable ? isSelected : undefined}
                onClick={() => {
                  onSelect(item.symbol);
                }}
                className={classNames(
                  "flex w-full items-center gap-3 rounded-field px-2 py-1.5 text-left leading-tight transition-colors duration-[var(--duration-fast)] motion-reduce:transition-none",
                  isChoosable && "hover:bg-surface-2",
                  isSelected && "bg-surface-2",
                  "focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-default",
                )}
              >
                <Monogram symbol={item.symbol} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{item.name}</span>
                  <span className="font-numeric text-xs text-text-muted">{item.symbol}</span>
                </span>
                {item.isRestricted ? (
                  <RestrictedValue item={item} isCompact />
                ) : (
                  <span className="flex flex-col items-end gap-0.5">
                    <span className="font-numeric text-sm tabular-nums">
                      {formatOverviewValue(item)}
                      <span className="ml-1 text-[11px] text-text-muted">{unitOf(item)}</span>
                    </span>
                    <ChangeValue ratio={item.changeRatio} className="text-xs" />
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
      <Link
        to="/markets?classe=INDEX"
        className="mt-auto inline-flex min-h-10 items-center gap-1 pt-2 text-sm text-accent-text hover:underline"
      >
        Voir tous les indices
        <ChevronRight aria-hidden="true" className="size-4" />
      </Link>
    </section>
  );
}
