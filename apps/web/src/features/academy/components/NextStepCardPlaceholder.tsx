import { Skeleton } from "@/shared/ui/Skeleton";

/**
 * La place de « Votre prochaine étape » pendant que les parcours arrivent : le même cadre, à la même
 * hauteur, pour que la carte n'ait pas à pousser la page en apparaissant (parcours « tous les
 * écrans », décalage au chargement de l'Académie, 08/11/2026).
 */
export function NextStepCardPlaceholder() {
  return (
    <div
      aria-hidden="true"
      className="flex flex-col gap-4 rounded-card border border-border bg-surface-2 p-6 lg:flex-row lg:items-center lg:justify-between"
    >
      <div className="flex flex-1 items-start gap-4">
        <Skeleton className="mt-1 size-7 shrink-0 rounded-full" />
        <div className="flex flex-1 flex-col gap-2">
          <Skeleton className="h-7 w-1/3" />
          <Skeleton className="h-6 w-3/4" />
          <Skeleton className="h-5 w-2/3" />
        </div>
      </div>
      <Skeleton className="h-11 w-56 shrink-0" />
    </div>
  );
}
