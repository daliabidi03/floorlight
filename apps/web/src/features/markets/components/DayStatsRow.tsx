import type { InstrumentDetail } from "@/shared/lib/api/generated/market-engine";
import { classNames } from "@/shared/lib/class-names";
import { useSurfaceClasses } from "@/shared/lib/surface";
import { TermLabel } from "@/shared/ui/TermLabel";

import { useLiveQuotes } from "../hooks/useLiveQuotes";
import { dayFiguresOf } from "../utils/day-figures";

/**
 * Les chiffres de la séance en une rangée, sous le graphique de l'Aperçu (EXT-230) : la même
 * cotation en direct que l'en-tête, aucun nouvel appel.
 */
export function DayStatsRow({ instrument }: { instrument: InstrumentDetail }) {
  const { quotes } = useLiveQuotes([instrument.symbol]);
  const surface = useSurfaceClasses();
  const live = quotes[instrument.symbol];
  if (live === undefined) {
    return null;
  }
  return (
    <section aria-label="Chiffres de la séance" className={classNames("rounded-card p-4", surface)}>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3 lg:grid-cols-5">
        {dayFiguresOf(live.quote, instrument.tickSize).map((figure) => (
          <div key={figure.label} className="flex min-w-0 flex-col">
            <dt className="text-sm text-text-muted">
              <TermLabel label={figure.label} code={figure.code} />
            </dt>
            <dd className="font-numeric text-text">{figure.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
