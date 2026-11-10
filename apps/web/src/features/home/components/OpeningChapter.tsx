import { ChapterContents } from "./ChapterContents";
import { LiveStatusBoard } from "./LiveStatusBoard";
import { PagePurpose } from "@/shared/ui/PagePurpose";

/**
 * Chapitre 00, l'ouverture du récit (ADR-015 D1 ; B2, ADR-022 D13) : une page de contenu, pas une
 * seconde page d'accueil. Le titre, la question à laquelle la page répond et le sommaire.
 * L'inscription vient à la fin du récit ; la planète des marchés est sur « Découvrir » (EXT-11).
 */
export function OpeningChapter() {
  return (
    <section id="ouverture" aria-labelledby="ouverture-title" className="pt-10 pb-16 md:pt-14">
      <div className="mx-auto max-w-6xl px-4 md:px-6">
        <h1
          id="ouverture-title"
          className="max-w-4xl font-display text-3xl leading-tight font-normal tracking-[-0.015em] text-balance md:text-5xl"
        >
          Comment fonctionne une salle de marché
        </h1>
        <PagePurpose />
        <p className="mt-4 max-w-3xl text-lg text-text-muted">
          Sept chapitres pour voir, avec les vrais modèles de la plateforme, comment naît un prix,
          comment un ordre s'exécute, comment on mesure un risque et ce qui tourne sous le capot.
          Argent virtuel, chiffres réels.
        </p>
        <div className="mt-6">
          <ChapterContents />
        </div>
        <div className="mt-8 max-w-md">
          <LiveStatusBoard />
        </div>
      </div>
    </section>
  );
}
