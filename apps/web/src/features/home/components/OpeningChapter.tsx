import { PageHeader } from "@/shared/ui/PageHeader";

import { ChapterContents } from "./ChapterContents";

/**
 * L'ouverture du récit (ADR-015 D1, EXT-97) : l'en-tête commun (EXT-87), puis le sommaire. Le récit
 * d'une vraie salle de marché ; ce que fait Floorlight est sur « Découvrir », son état en direct et
 * sa technique sur « À propos ».
 */
export function OpeningChapter() {
  return (
    <section id="ouverture" aria-labelledby="ouverture-title" className="pt-10 pb-16 md:pt-14">
      <div className="mx-auto max-w-6xl px-4 md:px-6">
        <PageHeader
          title={<span id="ouverture-title">La salle de marché</span>}
          description="Quatre chapitres : les trois bureaux, les métiers, la vie d'un ordre et le rôle du risque. Les deux derniers se jouent avec les vrais modèles de Floorlight, en argent virtuel."
        />
        <div className="mt-8">
          <ChapterContents />
        </div>
      </div>
    </section>
  );
}
