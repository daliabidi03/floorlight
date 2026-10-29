import { MarketsPlanet } from "@/features/markets/components/MarketsPlanet";
import { MaskReveal } from "@/shared/ui/motion/MaskReveal";
import { Reveal } from "@/shared/ui/motion/Reveal";
import { ScrollZoom } from "@/shared/ui/motion/ScrollZoom";

import { AccountActions } from "./AccountActions";
import { ChapterContents } from "./ChapterContents";
import { LiveStatusBoard } from "./LiveStatusBoard";

/**
 * Chapitre 00, l'ouverture (ADR-015 D1) : le nom, la question à laquelle la page répond, l'état
 * réel des places de cotation, l'inscription, le sommaire, puis la planète des marchés (EXT-11)
 * qui prend toute sa place au défilement.
 */
export function OpeningChapter() {
  return (
    <section id="ouverture" aria-labelledby="ouverture-title" className="pt-14 pb-20 md:pt-20">
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 px-4 md:px-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <p className="font-numeric text-xs tracking-widest text-accent-text uppercase">
            00 · Simulateur pédagogique de salle de marché
          </p>
          <MaskReveal
            as="h1"
            id="ouverture-title"
            text="Floorlight"
            isImmediate
            className="mt-4 font-display text-[clamp(3.5rem,10vw,8.5rem)] leading-[0.95] font-bold tracking-tight"
          />
          <MaskReveal
            as="p"
            text="Comment fonctionne une salle de marché, en direct."
            isImmediate
            className="mt-4 max-w-4xl font-display text-[clamp(1.75rem,3.6vw,3rem)] leading-tight text-balance"
          />
          <p className="mt-6 max-w-2xl text-lg text-text-muted">
            Sept chapitres pour voir, avec les vrais modèles de la plateforme, comment naît un prix,
            comment un ordre s'exécute, comment on mesure un risque et ce qui tourne sous le capot.
            Argent virtuel, chiffres réels.
          </p>
          <Reveal isOnView className="mt-8">
            <AccountActions />
          </Reveal>
        </div>
        <Reveal isOnView delay={0.2} className="lg:col-span-4 lg:self-end">
          <LiveStatusBoard />
        </Reveal>
        <div className="lg:col-span-12">
          <ChapterContents />
        </div>
      </div>

      <section aria-labelledby="planet-title" className="mx-auto mt-16 max-w-6xl px-4 md:px-6">
        <p className="font-numeric text-xs tracking-widest text-accent-text uppercase">En direct</p>
        <h2 id="planet-title" className="mt-2 text-xl">
          La planète des marchés
        </h2>
        <p className="mt-1 max-w-3xl text-sm text-text-muted">
          Chaque place de cotation s'allume à son ouverture et s'éteint à sa clôture, à l'heure
          réelle ; la nuit avance avec le soleil. Survolez une ville, ou choisissez-la dans la
          liste, pour voir son heure locale et son état.
        </p>
        <ScrollZoom className="mt-6">
          <MarketsPlanet variant="full" />
        </ScrollZoom>
      </section>
    </section>
  );
}
