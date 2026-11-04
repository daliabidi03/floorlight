import { MarketsPlanet } from "@/features/markets/components/MarketsPlanet";
import { ScrollZoom } from "@/shared/ui/motion/ScrollZoom";

import { ChapterContents } from "./ChapterContents";
import { LiveStatusBoard } from "./LiveStatusBoard";

/**
 * Chapitre 00, l'ouverture de « Découvrir » (ADR-015 D1 ; B2, ADR-022 D13) : une page de contenu,
 * pas une seconde page d'accueil. Le titre, la question à laquelle la page répond et le sommaire ;
 * puis la planète des marchés (EXT-11) et l'état de la salle en direct. L'inscription vient à la
 * fin du récit.
 */
export function OpeningChapter() {
  return (
    <section id="ouverture" aria-labelledby="ouverture-title" className="pt-10 pb-16 md:pt-14">
      <div className="mx-auto max-w-6xl px-4 md:px-6">
        <p className="font-numeric text-xs tracking-widest text-accent-text uppercase">Découvrir</p>
        <h1
          id="ouverture-title"
          className="mt-3 max-w-4xl font-display text-3xl leading-tight font-light tracking-[-0.03em] text-balance md:text-5xl"
        >
          Comment fonctionne une salle de marché
        </h1>
        <p className="mt-4 max-w-3xl text-lg text-text-muted">
          Sept chapitres pour voir, avec les vrais modèles de la plateforme, comment naît un prix,
          comment un ordre s'exécute, comment on mesure un risque et ce qui tourne sous le capot.
          Argent virtuel, chiffres réels.
        </p>
        <div className="mt-6">
          <ChapterContents />
        </div>
      </div>

      <section aria-labelledby="planet-title" className="mx-auto mt-14 max-w-6xl px-4 md:px-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-8">
            <p className="font-numeric text-xs tracking-widest text-accent-text uppercase">
              En direct
            </p>
            <h2 id="planet-title" className="mt-2 text-xl">
              La planète des marchés
            </h2>
            <p className="mt-1 max-w-3xl text-sm text-text-muted">
              Chaque place de cotation s'allume à son ouverture et s'éteint à sa clôture, à l'heure
              réelle ; la nuit avance avec le soleil. Survolez une ville, ou choisissez-la dans la
              liste, pour voir son heure locale et son état.
            </p>
          </div>
          <div className="lg:col-span-4">
            <LiveStatusBoard />
          </div>
        </div>
        <ScrollZoom className="mt-6">
          <MarketsPlanet variant="full" />
        </ScrollZoom>
      </section>
    </section>
  );
}
