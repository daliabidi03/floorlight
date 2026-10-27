import { Pause, Play } from "lucide-react";
import type { CSSProperties } from "react";
import { useState } from "react";
import { Link } from "react-router";

import type { InstrumentSummary } from "@/shared/lib/api/generated/market-engine";
import { classNames } from "@/shared/lib/class-names";
import { useMediaQuery } from "@/shared/lib/use-media-query";

import type { LiveQuote } from "../api/quote-store";
import { useInstrumentCatalogue } from "../hooks/useInstrumentCatalogue";
import { useLiveQuotes } from "../hooks/useLiveQuotes";
import { LivePrice } from "./LivePrice";
import { PriceChange } from "./PriceChange";

/** Vitesse du défilement : quelques secondes par cotation. */
const SECONDS_PER_ITEM = 4;

function TickerItems({
  instruments,
  quotes,
  isRepeat,
}: {
  instruments: InstrumentSummary[];
  quotes: Record<string, LiveQuote>;
  isRepeat: boolean;
}) {
  return (
    // La seconde copie ne sert qu'au défilement continu : cachée aux lecteurs d'écran et au clavier
    <ul aria-hidden={isRepeat || undefined} className="flex shrink-0">
      {instruments.map((instrument) => {
        const live = quotes[instrument.symbol];
        if (live === undefined) {
          return null;
        }
        return (
          <li key={instrument.symbol}>
            <Link
              to={`/markets/${instrument.symbol}`}
              tabIndex={isRepeat ? -1 : undefined}
              className="flex min-h-10 items-center gap-2 px-4 whitespace-nowrap hover:bg-surface-2"
            >
              <span className="font-numeric font-medium text-text">{instrument.symbol}</span>{" "}
              <LivePrice live={live} tickSize={instrument.tickSize} />{" "}
              <PriceChange quote={live.quote} />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Bandeau des cotations (docs/02 §4, élément 1) : défile en continu, s'arrête au survol, au
 * focus clavier ou avec le bouton Pause (WCAG 2.2.2) ; immobile et défilable à la main si
 * l'utilisateur a demandé moins d'animations.
 */
export function TickerBand() {
  const catalogue = useInstrumentCatalogue();
  const { quotes } = useLiveQuotes(catalogue.instruments.map((instrument) => instrument.symbol));
  const prefersReducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [isPaused, setIsPaused] = useState(false);
  const quoted = catalogue.instruments.filter(
    (instrument) => quotes[instrument.symbol] !== undefined,
  );
  if (quoted.length === 0) {
    return null;
  }
  const isMoving = !prefersReducedMotion && !isPaused;
  const trackStyle = {
    "--ticker-duration": `${String(quoted.length * SECONDS_PER_ITEM)}s`,
  } as CSSProperties;

  return (
    <section
      aria-label="Bandeau des cotations"
      className="group flex min-w-0 items-stretch border-b border-border bg-surface-1 text-sm"
    >
      {!prefersReducedMotion && (
        // Au-dessus de la piste : les cotations qui sortent à gauche passent sous le bouton (rognées
        // à l'écran, mais présentes dans la mise en page) ; elles ne doivent jamais le recouvrir.
        <button
          type="button"
          onClick={() => {
            setIsPaused(!isPaused);
          }}
          aria-label={
            isPaused
              ? "Reprendre le défilement des cotations"
              : "Mettre en pause le défilement des cotations"
          }
          className="relative z-10 flex size-10 shrink-0 items-center justify-center border-r border-border bg-surface-1 text-text-muted hover:text-text"
        >
          {isPaused ? (
            <Play size={14} aria-hidden="true" />
          ) : (
            <Pause size={14} aria-hidden="true" />
          )}
        </button>
      )}
      <div
        className={classNames("min-w-0 flex-1", isMoving ? "overflow-hidden" : "overflow-x-auto")}
      >
        <div
          style={trackStyle}
          className={classNames(
            "flex w-max",
            isMoving &&
              "animate-ticker group-hover:[animation-play-state:paused] group-focus-within:[animation-play-state:paused]",
          )}
        >
          <TickerItems instruments={quoted} quotes={quotes} isRepeat={false} />
          {isMoving && <TickerItems instruments={quoted} quotes={quotes} isRepeat />}
        </div>
      </div>
    </section>
  );
}
