import { Star } from "lucide-react";
import { Link } from "react-router";

import { InstrumentLogo } from "@/features/markets/components/InstrumentLogo";
import { LivePrice } from "@/features/markets/components/LivePrice";
import { PriceChange } from "@/features/markets/components/PriceChange";
import { QuoteSourceMark } from "@/features/markets/components/QuoteSourceMark";
import { useLiveQuotes } from "@/features/markets/hooks/useLiveQuotes";
import { useMarketFeedStatus } from "@/features/markets/hooks/useMarketFeedStatus";
import { useWatchlist } from "@/features/markets/hooks/useWatchlist";
import type { InstrumentSummary } from "@/shared/lib/api/generated/market-engine";
import { classNames } from "@/shared/lib/class-names";
import { useSurfaceClasses } from "@/shared/lib/surface";

/** Six instruments au plus : une bande, pas une liste à parcourir. */
const MAX_SHOWN = 6;

/**
 * La bande de ma liste de suivi (EXT-227), au-dessus du terminal : les instruments négociables que
 * je suis, au dernier cours et à la variation du jour, en direct ; un clic les met dans l'ordre.
 * Vide, elle le dit et mène aux marchés : aucun instrument n'y est mis à ma place.
 */
export function WatchlistStrip({
  instruments,
  selectedSymbol,
  onPick,
}: {
  /** Le catalogue déjà chargé par la page (logo, pas de cotation, source). */
  instruments: readonly InstrumentSummary[];
  selectedSymbol: string;
  onPick: (symbol: string) => void;
}) {
  const { watchlist } = useWatchlist();
  const surface = useSurfaceClasses();
  const instrumentOf = new Map(instruments.map((instrument) => [instrument.symbol, instrument]));
  const picks = (watchlist?.items ?? [])
    .map((item) => instrumentOf.get(item.symbol))
    .filter((instrument): instrument is InstrumentSummary => instrument?.isTradable === true)
    .slice(0, MAX_SHOWN);
  const { quotes } = useLiveQuotes(picks.map((instrument) => instrument.symbol));
  const platformSource = useMarketFeedStatus().status?.source;
  return (
    <section
      aria-label="Instruments suivis"
      className={classNames(
        "flex min-h-12 items-center gap-3 rounded-card px-4 py-1.5",
        "xl:[@media(max-height:800px)]:min-h-10 xl:[@media(max-height:800px)]:py-1",
        surface,
      )}
    >
      <Star size={16} aria-hidden="true" className="shrink-0 text-info-text" />
      {watchlist !== null && picks.length === 0 && (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-text-muted">
          Aucun instrument suivi.
          <Link to="/markets" className="font-medium text-accent-text underline underline-offset-2">
            Suivre un instrument
          </Link>
        </p>
      )}
      {/* relative : un texte pour lecteur d'écran (position absolue) reste dans la bande qui
      défile, au lieu d'élargir la page de 165 px à 390 px (audit du site, EXT-240) */}
      {picks.length > 0 && (
        <ul
          aria-label="Ma liste de suivi"
          className="relative flex min-w-0 flex-1 gap-2 overflow-x-auto"
        >
          {picks.map((instrument) => {
            const live = quotes[instrument.symbol];
            const isSelected = instrument.symbol === selectedSymbol;
            return (
              <li
                key={instrument.symbol}
                className={classNames(
                  "flex shrink-0 items-center gap-2 rounded-field border px-2 py-1 text-sm",
                  isSelected ? "border-accent bg-surface-2" : "border-border",
                )}
              >
                {/* Le bouton choisit l'instrument ; le cours et sa variation sont lus à côté */}
                <button
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => {
                    onPick(instrument.symbol);
                  }}
                  className="flex min-h-8 items-center gap-2 rounded-field px-1 hover:text-accent-text"
                >
                  {/* Décoratif : un monogramme ne s'ajoute pas au nom du bouton */}
                  <span aria-hidden="true" className="inline-flex">
                    <InstrumentLogo
                      logoUrl={instrument.logoUrl}
                      name={instrument.name}
                      symbol={instrument.symbol}
                    />
                  </span>
                  <span aria-hidden="true" className="font-numeric font-medium text-text">
                    {instrument.symbol}
                  </span>
                  <span className="sr-only">{`Choisir ${instrument.symbol} (${instrument.name})`}</span>
                </button>
                {live === undefined ? (
                  <span className="text-text-muted">—</span>
                ) : (
                  <span className="flex items-center gap-2 pr-1">
                    <span className="inline-flex items-center gap-1">
                      <QuoteSourceMark
                        source={live.quote.source}
                        provider={instrument.quoteProvider}
                        platformSource={platformSource}
                      />
                      <LivePrice live={live} tickSize={instrument.tickSize} />
                    </span>
                    <PriceChange quote={live.quote} />
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
