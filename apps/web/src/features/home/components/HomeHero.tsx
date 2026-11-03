import { lazy, Suspense } from "react";

import { useSession } from "@/features/auth/hooks/useSession";
import { methodHref, methodSourceName } from "@/features/sources/utils/methods";
import { formatPlainNumber } from "@/shared/i18n/format";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { MaskReveal } from "@/shared/ui/motion/MaskReveal";
import { SourceLink } from "@/shared/ui/SourceLink";

import { usePublicFigures } from "../hooks/usePublicFacts";
import { LiveRoomStatus } from "./LiveRoomStatus";

// La planète (d3-geo et les contours du monde) arrive après le texte : elle ne retarde pas le
// premier affichage (refonte 2, étape 2f) ; sa place est réservée, rien ne bouge à son arrivée
const PlanetBackdrop = lazy(async () => ({
  default: (await import("@/features/markets/components/PlanetBackdrop")).PlanetBackdrop,
}));

/** Largeurs mesurées de « 1 082 » (l'espace fine vaut une demi-chasse) et de « 30 » : rien ne bouge. */
const INSTRUMENTS_CLASSES = "inline-block min-w-[4.5ch] font-numeric text-text";
const PLACES_CLASSES = "inline-block min-w-[2ch] font-numeric text-text";

/**
 * L'ouverture de la page d'accueil (passe de design 3, docs/02 §12) : à gauche, le titre, une
 * phrase et son origine, l'inscription ; à droite, la planète des marchés, nette, et l'état de la
 * salle en direct. La planète est la seule audace de la page.
 */
export function HomeHero() {
  const status = useSession();
  const { figures } = usePublicFigures();
  const instruments = figures === null ? "—" : formatPlainNumber(figures.instruments);
  const places = figures === null ? "—" : formatPlainNumber(figures.places);
  return (
    <section aria-labelledby="hero-title" className="border-b border-border">
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 md:px-6 lg:grid-cols-12 lg:gap-8 lg:py-16">
        <div className="flex flex-col gap-6 lg:col-span-6">
          <MaskReveal
            as="h1"
            id="hero-title"
            text="La salle de marché, en direct."
            isImmediate
            className="font-display text-[clamp(2.75rem,6vw,4.75rem)] leading-[0.98] font-bold tracking-tight text-balance"
          />
          <p className="max-w-xl text-lg text-text-muted">
            Négociez avec de l'argent virtuel sur{" "}
            <span className={INSTRUMENTS_CLASSES}>{instruments}</span> actions, obligations,
            matières premières et devises de <span className={PLACES_CLASSES}>{places}</span>{" "}
            places, et voyez ce que chaque ordre coûte et risque.{" "}
            <SourceLink href={methodHref("catalogue")} sourceName={methodSourceName("catalogue")} />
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
          </div>
          {status !== "authenticated" && (
            <p className="-mt-3 text-xs text-text-muted">0 €, sans carte bancaire</p>
          )}
        </div>
        {/* Sur tablette, la planète passe sous le texte : sa largeur est bornée pour ne pas
            repousser les données d'un écran entier */}
        <figure className="flex w-full max-w-xl flex-col gap-3 lg:col-span-6 lg:max-w-none">
          <div className="aspect-[2/1] w-full">
            <Suspense fallback={null}>
              <PlanetBackdrop />
            </Suspense>
          </div>
          <figcaption>
            <LiveRoomStatus />
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
