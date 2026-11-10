import { useSession } from "@/features/auth/hooks/useSession";
import { usePublicPlaces } from "@/features/markets/hooks/usePublicPlaces";
import { formatClock, formatPlainNumber } from "@/shared/i18n/format";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import type { Provenance } from "@/shared/lib/provenance";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { MaskReveal } from "@/shared/ui/motion/MaskReveal";
import { SourceHint } from "@/shared/ui/SourceHint";

import { usePublicFigures } from "../hooks/usePublicFacts";
import { catalogueProvenance, openPlacesProvenance } from "../utils/provenance";
import { heroCountOf, NEXT_CHANGE_VERBS, roomStatusOf } from "../utils/room-status";
import { HeroVideo } from "./HeroVideo";
import { PagePurpose } from "@/shared/ui/PagePurpose";

const NOT_KNOWN = "—";
const NO_BREAK_SPACE = "\u00a0";
const NO_PROVENANCE: Provenance = { sources: [] };

/**
 * Le premier écran (ADR-033 D2) : le port de Hong Kong de nuit, en boucle. Le chiffre des
 * instruments cotés et l'état des places sont les faits du moment, sans aucun cours. Toujours de
 * nuit, y compris en thème clair : le titre se lit sur la vidéo, la section suivante porte le thème
 * choisi.
 */
export function HomeHero() {
  const status = useSession();
  const { figures } = usePublicFigures();
  const { places } = usePublicPlaces();
  const timezone = usePreferencesStore((state) => state.timezone);
  const room = roomStatusOf(places);
  const isKnown = places.length > 0;
  const heroCount = heroCountOf(places, figures?.instruments ?? null);
  return (
    <section
      id="ouverture"
      aria-labelledby="hero-title"
      data-theme="dark"
      className="relative isolate overflow-hidden bg-[var(--night-0)] text-text"
    >
      <HeroVideo />
      <div aria-hidden="true" className="hero-veil absolute inset-0 -z-10" />
      <div className="mx-auto flex min-h-[calc(100svh-4rem)] max-w-[1500px] flex-col px-4 pt-[clamp(2rem,8vh,5.5rem)] pb-6 md:px-8">
        <div className="flex max-w-4xl flex-col gap-5">
          <MaskReveal
            as="h1"
            id="hero-title"
            text="Voyez clair dans les marchés."
            isImmediate
            className="font-display text-[clamp(3rem,7.4vw,7.25rem)] leading-[0.98] font-light tracking-[-0.02em] text-balance"
          />
          <p className="max-w-2xl text-lg text-balance text-text md:text-xl">
            Un simulateur de salle de marché : de l'argent virtuel, de vraies règles, et le coût de
            chaque ordre sous vos yeux.
          </p>
          <PagePurpose />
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
          <div className="hero-readout min-h-28">
            <SourceHint
              provenance={
                heroCount.isRoomClosed && figures !== null
                  ? catalogueProvenance(figures)
                  : openPlacesProvenance(places)
              }
              label={heroCount.label}
              className="font-display text-[clamp(3.25rem,6.5vw,5.75rem)] leading-none font-light tracking-[-0.02em] lining-nums tabular-nums"
            >
              {heroCount.count === null ? NOT_KNOWN : formatPlainNumber(heroCount.count)}
            </SourceHint>
            {/* Le chiffre finit sa ligne : quand il arrive, aucun texte n'est poussé. Sur un écran
                étroit, « sur 1 105 » fait passer la phrase sur deux lignes : elles sont réservées
                d'avance, et le nombre garde sa place (5 chiffres) avant d'arriver, pour que le bas
                de l'ouverture ne bouge pas à l'arrivée des chiffres */}
            <p className="mt-2 text-lg max-md:min-h-[2lh]">
              {heroCount.label}
              {!heroCount.isRoomClosed && (
                <>
                  , sur{" "}
                  <SourceHint
                    provenance={figures === null ? NO_PROVENANCE : catalogueProvenance(figures)}
                    label="instruments au catalogue"
                    className="inline-block min-w-[5ch] font-numeric"
                  >
                    {figures === null ? NOT_KNOWN : formatPlainNumber(figures.instruments)}
                  </SourceHint>
                </>
              )}
            </p>
          </div>
          <div className="glass-pane flex min-h-24 flex-col justify-center gap-0.5 px-5 py-3 text-sm">
            {/* Le libellé d'abord, les nombres ensuite : « place ouverte » devenu « places
                ouvertes » à l'arrivée des places poussait le nombre de fin (Lighthouse du 08/11/2026) */}
            <p className="text-text-muted">
              Places ouvertes :{" "}
              <SourceHint
                provenance={openPlacesProvenance(places)}
                label="places ouvertes"
                className="inline-block w-[2ch] font-numeric text-text"
              >
                {isKnown ? formatPlainNumber(room.openCount) : NOT_KNOWN}
              </SourceHint>{" "}
              sur {isKnown ? formatPlainNumber(room.placeCount) : NOT_KNOWN}
            </p>
            {/* Une ligne réservée, même vide : la vitre ne grandit pas quand les places arrivent */}
            <p className="truncate text-text">
              {room.next === null ? (
                NO_BREAK_SPACE
              ) : (
                <>
                  {room.next.placeName} {NEXT_CHANGE_VERBS[room.next.becomes]} à{" "}
                  <span className="font-numeric">{formatClock(room.next.at, timezone)}</span>
                </>
              )}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
