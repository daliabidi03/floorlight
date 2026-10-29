import { Pause, Play } from "lucide-react";
import type { CSSProperties } from "react";
import { useState } from "react";

import type { DataSource, InstrumentSummary } from "@/shared/lib/api/generated/market-engine";
import { classNames } from "@/shared/lib/class-names";
import { useMediaQuery } from "@/shared/lib/use-media-query";

import { useInstrumentCatalogue } from "../hooks/useInstrumentCatalogue";
import { useMarketFeedStatus } from "../hooks/useMarketFeedStatus";
import { useQuotedSymbols, useQuoteSubscriptions } from "../hooks/useLiveQuotes";
import { TickerItem } from "./TickerItem";

/** Vitesse du défilement : quelques secondes par cotation. */
const SECONDS_PER_ITEM = 4;

function TickerItems({
  instruments,
  isRepeat,
  platformSource,
}: {
  instruments: InstrumentSummary[];
  isRepeat: boolean;
  platformSource: DataSource | undefined;
}) {
  return (
    // La seconde copie ne sert qu'au défilement continu : cachée aux lecteurs d'écran et au clavier
    <ul aria-hidden={isRepeat || undefined} className="flex shrink-0">
      {instruments.map((instrument) => (
        <TickerItem
          key={instrument.symbol}
          instrument={instrument}
          isRepeat={isRepeat}
          platformSource={platformSource}
        />
      ))}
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
  const platformSource = useMarketFeedStatus().status?.source;
  const symbols = catalogue.instruments.map((instrument) => instrument.symbol);
  // Chaque élément lit sa propre cotation : une cotation ne redessine que son élément (NFR-01)
  useQuoteSubscriptions(symbols);
  const quotedSymbols = useQuotedSymbols(symbols);
  const prefersReducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [isPaused, setIsPaused] = useState(false);
  const quoted = catalogue.instruments.filter((instrument) =>
    quotedSymbols.includes(instrument.symbol),
  );
  if (quoted.length === 0) {
    // Le bandeau garde sa hauteur en attendant les cotations : rien ne bouge à leur arrivée
    return (
      <section
        aria-label="Bandeau des cotations"
        aria-busy="true"
        className="border-b border-border bg-surface-1 text-sm text-text-muted"
      >
        <p className="flex min-h-10 items-center px-4">En attente des premières cotations…</p>
      </section>
    );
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
          <TickerItems instruments={quoted} isRepeat={false} platformSource={platformSource} />
          {isMoving && (
            <TickerItems instruments={quoted} isRepeat platformSource={platformSource} />
          )}
        </div>
      </div>
    </section>
  );
}
