import { classNames } from "@/shared/lib/class-names";
import { useSurfaceClasses } from "@/shared/lib/surface";
import { Skeleton } from "@/shared/ui/Skeleton";

/**
 * Place de l'en-tête pendant le chargement des portefeuilles : même cadre et même hauteur que
 * DashboardHero, rien ne bouge quand la valeur arrive.
 */
export function DashboardHeroPlaceholder() {
  const surface = useSurfaceClasses();
  return (
    <section
      aria-busy="true"
      aria-label="Portefeuille en cours de chargement"
      className={classNames("rounded-card p-6", surface)}
    >
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto] lg:items-center">
        <div className="flex min-h-28 flex-col justify-center gap-2">
          <Skeleton className="h-5 w-full max-w-40" />
          <Skeleton className="h-11 w-full max-w-64" />
          <div className="flex flex-col gap-1">
            <Skeleton className="h-6 w-full max-w-56" />
            <Skeleton className="h-6 w-full max-w-72" />
          </div>
        </div>
        <div className="flex min-h-28 flex-col justify-center gap-2">
          <Skeleton className="h-14 w-full max-w-60" />
          <Skeleton className="h-6 w-full max-w-40" />
        </div>
        <Skeleton className="h-24 w-full max-w-56" />
      </div>
    </section>
  );
}
