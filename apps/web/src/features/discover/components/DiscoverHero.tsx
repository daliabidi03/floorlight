import { DiscoverActions } from "./DiscoverActions";
import { DiscoverFigures } from "./DiscoverFigures";
import { PagePurpose } from "@/shared/ui/PagePurpose";

/** Le premier écran de « Découvrir » (EXT-21) : ce qu'est Floorlight, dit à qui n'en a jamais entendu parler. */
export function DiscoverHero() {
  return (
    <section
      aria-labelledby="discover-title"
      className="mx-auto flex max-w-[1500px] flex-col gap-10 px-4 pt-12 pb-16 md:px-8 md:pt-20 md:pb-24"
    >
      <h1
        id="discover-title"
        className="max-w-[17ch] font-display text-[clamp(2.75rem,7.2vw,6.75rem)] leading-[1.02] font-extralight tracking-[-0.045em] text-balance"
      >
        Une salle de marché où l'on apprend sans risque
      </h1>
      <PagePurpose />
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-end">
        <div className="flex flex-col gap-6 lg:col-span-7">
          <p className="max-w-2xl text-xl leading-relaxed text-text">
            Floorlight reproduit le poste d'un opérateur de marché. Actions, obligations, matières
            premières, devises. Les cours sont réels quand une source les publie. Votre argent, lui,
            reste virtuel.
          </p>
          <DiscoverActions />
        </div>
        <div className="lg:col-span-5">
          <DiscoverFigures />
        </div>
      </div>
    </section>
  );
}
