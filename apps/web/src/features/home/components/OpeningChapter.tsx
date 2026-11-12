import { PageHeader } from "@/shared/ui/PageHeader";

import { ChapterContents } from "./ChapterContents";
import { LiveStatusBoard } from "./LiveStatusBoard";

/**
 * Chapitre 00, l'ouverture du récit (ADR-015 D1 ; B2, ADR-022 D13) : une page de contenu, pas une
 * seconde page d'accueil. L'en-tête commun (EXT-87), puis le sommaire et l'état de la salle.
 * L'inscription vient à la fin du récit ; la planète des marchés est sur « Découvrir » (EXT-11).
 */
export function OpeningChapter() {
  return (
    <section id="ouverture" aria-labelledby="ouverture-title" className="pt-10 pb-16 md:pt-14">
      <div className="mx-auto max-w-6xl px-4 md:px-6">
        <PageHeader
          title={<span id="ouverture-title">Visiter la salle</span>}
          description="Sept chapitres pour voir, avec les vrais modèles de la plateforme, comment naît un prix, comment un ordre s'exécute, comment on mesure un risque et ce qui tourne sous le capot. Argent virtuel, chiffres réels."
        />
        <div className="mt-8">
          <ChapterContents />
        </div>
        <div className="mt-8 max-w-md">
          <LiveStatusBoard />
        </div>
      </div>
    </section>
  );
}
