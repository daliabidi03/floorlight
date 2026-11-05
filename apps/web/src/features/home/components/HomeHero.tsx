import { useMemo, useState } from "react";

import { useSession } from "@/features/auth/hooks/useSession";
import { usePublicPlaces } from "@/features/markets/hooks/usePublicPlaces";
import { formatClock, formatPlainNumber } from "@/shared/i18n/format";
import { classNames } from "@/shared/lib/class-names";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import type { Provenance } from "@/shared/lib/provenance";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { MaskReveal } from "@/shared/ui/motion/MaskReveal";
import { SourceHint } from "@/shared/ui/SourceHint";

import { usePublicFigures } from "../hooks/usePublicFacts";
import { floorSummaryOf } from "../utils/light-floor";
import { catalogueProvenance, openPlacesProvenance, placeProvenance } from "../utils/provenance";
import { NEXT_CHANGE_VERBS, placeStateText, roomStatusOf } from "../utils/room-status";
import { HeroVideo } from "./HeroVideo";
import { LightFloor } from "./LightFloor";
import { MediaCredit } from "./MediaCredit";

const NOT_KNOWN = "—";
const NO_PROVENANCE: Provenance = { sources: [] };

/**
 * Le premier écran (ADR-033 D2, D3) : le port de Hong Kong de nuit, et sur l'eau le plancher de
 * lumière, une dalle par instrument du catalogue, allumée quand sa place est ouverte. C'est la salle
 * de marché du monde, à cet instant. Toujours de nuit, y compris en thème clair : le titre se lit
 * sur la vidéo, la section suivante porte le thème choisi.
 */
export function HomeHero() {
  const status = useSession();
  const { figures } = usePublicFigures();
  const { places } = usePublicPlaces();
  const timezone = usePreferencesStore((state) => state.timezone);
  const [hoveredCode, setHoveredCode] = useState<string | null>(null);
  const summary = useMemo(() => floorSummaryOf(places), [places]);
  const room = roomStatusOf(places);
  const hovered = places.find((place) => place.code === hoveredCode) ?? null;
  const isKnown = places.length > 0;
  return (
    <section
      id="ouverture"
      aria-labelledby="hero-title"
      data-theme="dark"
      className="relative isolate overflow-hidden bg-[var(--night-0)] text-text"
    >
      <HeroVideo />
      <div aria-hidden="true" className="hero-veil absolute inset-0 -z-10" />
      <LightFloor places={places} onHover={setHoveredCode} />
      <div className="mx-auto flex min-h-[calc(100svh-4rem)] max-w-[1500px] flex-col px-4 pt-[clamp(2rem,8vh,5.5rem)] pb-6 md:px-8">
        <div className="flex max-w-4xl flex-col gap-5">
          <MaskReveal
            as="h1"
            id="hero-title"
            text="Voyez clair dans les marchés."
            isImmediate
            className="font-display text-[clamp(3rem,7.4vw,7.25rem)] leading-[0.98] font-extralight tracking-[-0.05em] text-balance"
          />
          <p className="max-w-2xl text-lg text-balance text-text md:text-xl">
            Un simulateur de salle de marché : de l'argent virtuel, de vraies règles, et le coût de
            chaque ordre sous vos yeux.
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
            {status === "authenticated" ? (
              <ButtonLink to="/dashboard">Ouvrir le simulateur</ButtonLink>
            ) : (
              <ButtonLink to="/register">Commencer gratuitement</ButtonLink>
            )}
            <ButtonLink to="/markets" variant="ghost">
              Voir les marchés
            </ButtonLink>
            {status !== "authenticated" && (
              <span className="text-sm text-text-muted">0 €, sans carte bancaire</span>
            )}
          </div>
        </div>

        <div className="mt-auto grid grid-cols-1 items-end gap-4 pt-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
          <div className="hero-readout min-h-32">
            <p className="flex flex-col gap-x-3 sm:flex-row sm:items-baseline">
              <SourceHint
                provenance={openPlacesProvenance(places)}
                label={`${isKnown ? formatPlainNumber(summary.lit) : NOT_KNOWN} instruments cotés en ce moment`}
                className="min-w-[2.2ch] font-display text-[clamp(3.25rem,6.5vw,5.75rem)] leading-none font-extralight tracking-[-0.05em] tabular-nums"
              >
                {isKnown ? formatPlainNumber(summary.lit) : NOT_KNOWN}
              </SourceHint>
              <span className="text-lg">instruments cotés en ce moment</span>
            </p>
            <p className="mt-2 max-w-xl text-sm text-text">
              sur{" "}
              {/* Le même élément avant et après les chiffres : la ligne ne bouge pas d'un pixel */}
              <SourceHint
                provenance={figures === null ? NO_PROVENANCE : catalogueProvenance(figures)}
                label={`${figures === null ? NOT_KNOWN : formatPlainNumber(figures.instruments)} instruments au catalogue`}
                className="font-numeric text-text"
              >
                {figures === null ? NOT_KNOWN : formatPlainNumber(figures.instruments)}
              </SourceHint>
              . Chaque point du sol est un instrument : il s'allume quand sa place est ouverte.
            </p>
          </div>
          <div
            aria-live="polite"
            className={classNames(
              "glass-pane min-h-24 flex-col justify-center gap-0.5 px-5 py-3 text-sm",
              // Sur écran étroit, le plancher passe d'abord : la vitre vient au toucher d'une place
              hovered === null ? "hidden lg:flex" : "flex",
            )}
          >
            {hovered === null ? (
              <>
                <p className="text-text-muted">
                  <SourceHint
                    provenance={openPlacesProvenance(places)}
                    label={`${isKnown ? formatPlainNumber(room.openCount) : NOT_KNOWN} places ouvertes sur ${isKnown ? formatPlainNumber(room.placeCount) : NOT_KNOWN}`}
                    className="font-numeric text-text"
                  >
                    {isKnown ? formatPlainNumber(room.openCount) : NOT_KNOWN}
                  </SourceHint>{" "}
                  places ouvertes sur {isKnown ? formatPlainNumber(room.placeCount) : NOT_KNOWN}
                </p>
                <p className="min-h-5 text-text">
                  {room.next !== null && (
                    <>
                      {room.next.placeName} {NEXT_CHANGE_VERBS[room.next.becomes]} à{" "}
                      <span className="font-numeric">{formatClock(room.next.at, timezone)}</span>
                    </>
                  )}
                </p>
              </>
            ) : (
              <>
                <p className="truncate font-medium text-text">
                  <SourceHint provenance={placeProvenance(hovered)} label={hovered.name}>
                    {hovered.name}
                  </SourceHint>
                </p>
                <p className="min-h-5 text-text-muted">{placeStateText(hovered, timezone)}</p>
              </>
            )}
          </div>
        </div>
        <MediaCredit />
      </div>
    </section>
  );
}
