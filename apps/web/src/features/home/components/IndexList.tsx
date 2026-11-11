import { ChevronRight } from "lucide-react";
import { Link } from "react-router";

import type {
  OverviewItemResponse,
  PublicPlaceResponse,
} from "@/shared/lib/api/generated/market-engine";
import { classNames } from "@/shared/lib/class-names";
import { ChangeValue } from "@/shared/ui/ChangeValue";
import { SourceHint } from "@/shared/ui/SourceHint";
import { InstrumentLogo } from "@/features/markets/components/InstrumentLogo";

import { ReservedSummary } from "./ReservedSummary";

import { formatOverviewValue, rateChangeText, unitOf } from "../utils/overview";
import { itemProvenance } from "../utils/provenance";

/**
 * La liste à droite du grand graphique : choisir une ligne la montre en grand. Les indices majeurs
 * pour un utilisateur connecté ; pour un visiteur, tout ce qu'il peut voir (indices et taux), et
 * les cours réservés aux inscrits résumés en une ligne, avec la raison (passe de design 3).
 */
export function IndexList({
  title,
  items,
  reservedCount,
  places,
  selected,
  onSelect,
}: {
  title: string;
  items: OverviewItemResponse[];
  reservedCount: number;
  places: PublicPlaceResponse[];
  selected: string | null;
  onSelect: (symbol: string) => void;
}) {
  return (
    <section
      aria-labelledby="major-indices-title"
      className="flex min-w-0 flex-col self-start rounded-card surface-glass border p-5"
    >
      <h3 id="major-indices-title" className="text-lg">
        {title}
      </h3>
      <ul className="mt-1 flex flex-col divide-y divide-border">
        {items.map((item) => {
          const isChoosable = item.lastValue !== null;
          const isSelected = item.symbol === selected;
          return (
            <li
              key={item.symbol}
              className={classNames(
                "flex items-center gap-2 rounded-field",
                isSelected && "bg-surface-2",
              )}
            >
              <button
                type="button"
                disabled={!isChoosable}
                aria-pressed={isChoosable ? isSelected : undefined}
                onClick={() => {
                  onSelect(item.symbol);
                }}
                className={classNames(
                  "flex min-w-0 flex-1 items-center gap-3 rounded-field px-2 py-1.5 text-left leading-tight transition-colors duration-[var(--duration-fast)] motion-reduce:transition-none",
                  isChoosable && "hover:bg-surface-2",
                  "focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-default",
                )}
              >
                <InstrumentLogo
                  logoUrl={item.logoUrl}
                  name={item.name}
                  symbol={item.symbol}
                  size="row"
                />
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 block text-sm font-medium">{item.name}</span>
                  {item.symbol !== item.name && (
                    <span className="font-numeric text-sm text-text-muted">{item.symbol}</span>
                  )}
                </span>
              </button>
              {isChoosable && (
                <SourceHint
                  provenance={itemProvenance(item, places)}
                  label={item.name}
                  className="flex shrink-0 flex-col items-end gap-0.5"
                >
                  <span className="font-numeric text-sm tabular-nums">
                    {formatOverviewValue(item)}
                    <span className="ml-1 text-xs text-text-muted">{unitOf(item)}</span>
                  </span>
                  <ChangeValue
                    ratio={item.changeRatio}
                    text={rateChangeText(item)}
                    direction={item.change ?? 0}
                    isNeutral={item.kind === "RATE"}
                    className="text-xs"
                  />
                </SourceHint>
              )}
            </li>
          );
        })}
      </ul>
      {reservedCount > 0 && (
        <div className="mt-3 border-t border-border pt-3">
          <ReservedSummary count={reservedCount} noun="cours" />
        </div>
      )}
      <Link
        to="/markets?classe=INDEX"
        className="mt-3 inline-flex min-h-10 items-center gap-1 text-sm text-accent-text hover:underline"
      >
        Voir tous les indices
        <ChevronRight aria-hidden="true" className="size-4" />
      </Link>
    </section>
  );
}
