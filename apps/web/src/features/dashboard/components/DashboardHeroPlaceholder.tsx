import { Skeleton } from "@/shared/ui/Skeleton";

/** La hauteur d'une carte de la vue d'ensemble (gain / perte, valeur du portefeuille). */
const OVERVIEW_CARD_HEIGHT = "h-[31rem]";

/**
 * La place de la vue d'ensemble pendant le chargement des portefeuilles (EXT-89, ADR-013 D9) : la
 * ligne de contexte, les onglets et les deux cartes principales, à leur taille. Ce qui suit (la
 * visite, le guide) reste où il sera quand les chiffres arrivent : rien ne bouge.
 */
export function DashboardHeroPlaceholder() {
  return (
    <section
      aria-busy="true"
      aria-label="Portefeuille en cours de chargement"
      className="flex flex-col gap-6"
    >
      <div className="flex flex-wrap items-center gap-3">
        <Skeleton className="h-11 w-72 max-w-full rounded-full" />
        <Skeleton className="h-7 w-16 rounded-full" />
      </div>
      <Skeleton className="h-12 w-full max-w-md" />
      <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-2">
        <Skeleton className={`${OVERVIEW_CARD_HEIGHT} w-full rounded-card`} />
        <Skeleton className={`${OVERVIEW_CARD_HEIGHT} w-full rounded-card`} />
      </div>
    </section>
  );
}
