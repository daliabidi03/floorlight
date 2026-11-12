import { PageHeader } from "@/shared/ui/PageHeader";

import { DiscoverActions } from "./DiscoverActions";
import { DiscoverFigures } from "./DiscoverFigures";

/**
 * Le premier écran de « Découvrir » (EXT-21) : ce qu'est Floorlight, dit à qui n'en a jamais entendu
 * parler. L'en-tête commun (EXT-87), puis les chiffres de la plateforme.
 */
export function DiscoverHero() {
  return (
    <section
      aria-labelledby="discover-title"
      className="mx-auto flex max-w-[1500px] flex-col gap-10 px-4 pt-12 pb-16 md:px-8 md:pt-20 md:pb-24"
    >
      <PageHeader
        title={<span id="discover-title">Apprendre sans risque</span>}
        description="Floorlight reproduit le poste d'un opérateur de marché : actions, obligations, matières premières, devises. Les cours sont réels quand une source les publie ; votre argent, lui, reste virtuel."
        actions={<DiscoverActions />}
      />
      <DiscoverFigures />
    </section>
  );
}
