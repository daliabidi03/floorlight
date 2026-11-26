import { Pause, Play } from "lucide-react";
import type { CSSProperties } from "react";
import { memo, useDeferredValue, useMemo, useRef, useState } from "react";

import type { DataSource, InstrumentSummary } from "@/shared/lib/api/generated/market-engine";
import { classNames } from "@/shared/lib/class-names";
import { useMediaQuery } from "@/shared/lib/use-media-query";

import { useFeaturedInstruments } from "../hooks/useInstrumentCatalogue";
import { useMarketFeedStatus } from "../hooks/useMarketFeedStatus";
import { useOnlyFullyVisibleLinks } from "../hooks/useOnlyFullyVisibleLinks";
import type { LiveQuote } from "../api/quote-store";
import { useLiveQuotes } from "../hooks/useLiveQuotes";
import { TickerItem } from "./TickerItem";

/** Vitesse du défilement : quelques secondes par cotation. */
const SECONDS_PER_ITEM = 4;

/**
 * Une copie de la piste : mémorisée, elle ne se redessine qu'avec les cotations différées
 * (useDeferredValue), dans un rendu que React découpe en tranches de quelques millisecondes ; un lot
 * de cotations ne bloque jamais le navigateur (aucune tâche longue, NFR-01).
 */
const TickerItems = memo(function TickerItems({
  instruments,
  quotes,
  isRepeat,
  platformSource,
}: {
  instruments: InstrumentSummary[];
  quotes: Record<string, LiveQuote>;
  isRepeat: boolean;
  platformSource: DataSource | undefined;
}) {
  return (
    // La seconde copie ne sert qu'au défilement continu : cachée aux lecteurs d'écran et au clavier
    <ul aria-hidden={isRepeat || undefined} className="flex shrink-0">
      {instruments.map((instrument) => {
        const live = quotes[instrument.symbol];
        return live === undefined ? null : (
          <TickerItem
            key={instrument.symbol}
            instrument={instrument}
            live={live}
            isRepeat={isRepeat}
            platformSource={platformSource}
          />
        );
      })}
    </ul>
  );
});

/**
 * Bandeau des cotations (docs/02 §4, élément 1) : défile en continu, s'arrête au survol, au
 * focus clavier ou avec le bouton Pause (WCAG 2.2.2) ; immobile et défilable à la main si
 * l'utilisateur a demandé moins d'animations.
 */
export function TickerBand() {
  // Le catalogue d'origine (62 instruments), lu seul : jamais les plus de 1 000 du catalogue élargi
  // (ADR-016), qui pesaient 381 Kio sur chaque écran (EXT-129)
  const { instruments: featured } = useFeaturedInstruments();
  const platformSource = useMarketFeedStatus().status?.source;
  const symbols = featured.map((instrument) => instrument.symbol);
  const { quotes } = useLiveQuotes(symbols);
  // Le rendu de la piste suit les cotations sans jamais retarder l'image suivante (NFR-01)
  const deferredQuotes = useDeferredValue(quotes);
  const prefersReducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [isPaused, setIsPaused] = useState(false);
  // Liste stable tant que les instruments cotés ne changent pas : la piste mémorisée n'est pas
  // redessinée à chaque rendu du bandeau, seulement quand ses cotations différées arrivent
  const quotedKey = featured
    .filter((instrument) => deferredQuotes[instrument.symbol] !== undefined)
    .map((instrument) => instrument.symbol)
    .join(",");
  const quotedInstruments = useMemo(() => {
    const quotedSymbols = new Set(quotedKey.split(","));
    return featured.filter((instrument) => quotedSymbols.has(instrument.symbol));
  }, [featured, quotedKey]);
  const viewport = useRef<HTMLDivElement>(null);
  useOnlyFullyVisibleLinks(
    viewport,
    `${quotedKey}|${String(prefersReducedMotion)}|${String(isPaused)}`,
  );
  if (quotedInstruments.length === 0) {
    // Le bandeau garde sa hauteur en attendant les cotations : rien ne bouge à leur arrivée
    return (
      <section
        aria-label="Bandeau des cotations"
        aria-busy="true"
        className="border-b border-border bg-bg text-sm text-text-muted"
      >
        <p className="flex min-h-[calc(1.75rem-1px)] items-center px-4">
          En attente des premières cotations…
        </p>
      </section>
    );
  }
  const isMoving = !prefersReducedMotion && !isPaused;
  const trackStyle = {
    "--ticker-duration": `${String(quotedInstruments.length * SECONDS_PER_ITEM)}s`,
  } as CSSProperties;

  return (
    <section
      aria-label="Bandeau des cotations"
      className="group flex min-w-0 items-stretch border-b border-border bg-bg text-sm"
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
          className="relative z-10 flex h-[calc(1.75rem-1px)] w-7 shrink-0 items-center justify-center border-r border-border bg-bg text-text-muted hover:text-text"
        >
          {isPaused ? (
            <Play size={14} aria-hidden="true" />
          ) : (
            <Pause size={14} aria-hidden="true" />
          )}
        </button>
      )}
      {/* « relative » : les textes réservés aux lecteurs d'écran (position absolue) se placent dans
          la piste et y sont rognés. Sans lui, à l'arrêt (moins d'animations, pause), ils se
          plaçaient par rapport à la page, à 15 000 px, et la page défilait de côté */}
      <div
        ref={viewport}
        className={classNames(
          "relative min-w-0 flex-1",
          // En mouvement, les cotations entrent et sortent en fondu (44 px) : une valeur à moitié
          // sortie est invisible, jamais tronquée en une autre valeur (critique du 23/11/2026)
          isMoving
            ? "overflow-hidden [mask-image:linear-gradient(90deg,transparent,transparent_0.75rem,#000_2.75rem,#000_calc(100%-2.75rem),transparent_calc(100%-0.75rem),transparent)]"
            : "overflow-x-auto",
        )}
      >
        <div
          style={trackStyle}
          className={classNames(
            "flex w-max",
            isMoving &&
              "animate-ticker group-hover:[animation-play-state:paused] group-focus-within:[animation-play-state:paused]",
          )}
        >
          <TickerItems
            instruments={quotedInstruments}
            quotes={deferredQuotes}
            isRepeat={false}
            platformSource={platformSource}
          />
          {isMoving && (
            <TickerItems
              instruments={quotedInstruments}
              quotes={deferredQuotes}
              isRepeat
              platformSource={platformSource}
            />
          )}
        </div>
      </div>
    </section>
  );
}
