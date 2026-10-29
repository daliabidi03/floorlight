import { Skeleton } from "@/shared/ui/Skeleton";

/**
 * Place de l'en-tête pendant le chargement des portefeuilles : même cadre et même hauteur que
 * DashboardHero, rien ne bouge quand la valeur arrive.
 */
export function DashboardHeroPlaceholder() {
  return (
    <section
      aria-busy="true"
      aria-label="Portefeuille en cours de chargement"
      className="rounded-card border border-border bg-surface-1 p-6"
    >
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto] lg:items-center">
        <div className="flex min-h-28 flex-col justify-center gap-2">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-5 w-72" />
        </div>
        <div className="flex min-h-28 flex-col justify-center">
          <Skeleton className="h-14 w-full max-w-60" />
        </div>
        <Skeleton className="h-24 w-56" />
      </div>
    </section>
  );
}
