import { Skeleton } from "@/shared/ui/Skeleton";

/**
 * La place de « Votre prochaine étape » pendant que les parcours et la progression arrivent : le
 * même cadre, à peu près à la même hauteur (titre, place de la leçon, titre de la leçon,
 * marque-page, bouton, ce qui reste), pour que la carte n'ait pas à pousser la page en apparaissant
 * (parcours « tous les écrans », 08/11/2026 ; EXT-239).
 */
export function NextStepCardPlaceholder() {
  return (
    <div
      aria-hidden="true"
      className="grid grid-cols-1 overflow-hidden rounded-card border border-border bg-surface-1 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]"
    >
      <div className="flex flex-col gap-5 p-5 sm:p-6">
        <div className="flex flex-col gap-1">
          <Skeleton className="h-7 w-1/2" />
          <Skeleton className="h-5 w-1/3" />
        </div>
        <Skeleton className="h-16 w-3/4 sm:h-8" />
        <div className="flex flex-col gap-2">
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </div>
        <Skeleton className="h-11 w-64" />
        <Skeleton className="h-10 w-full" />
      </div>
      <div className="flex flex-col gap-3 border-t border-border p-6 lg:border-t-0 lg:border-l">
        <Skeleton className="h-5 w-1/2" />
        <Skeleton className="h-24 w-full" />
      </div>
    </div>
  );
}
