import type { ReactNode } from "react";

/**
 * La barre d'outils d'un tableau (audit du 23/12/2026) : la recherche prend la place qui reste, les
 * filtres la suivent, les outils du tableau (vues, colonnes, export) forment un seul groupe à droite.
 */
export function TableToolbar({
  search,
  filters,
  tools,
}: {
  search: ReactNode;
  filters?: ReactNode;
  tools?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-end">
      <div className="flex min-w-0 items-end gap-1 md:min-w-72 md:flex-1">{search}</div>
      <div className="flex flex-wrap items-end gap-2">
        {filters}
        {tools !== undefined && (
          <div role="group" aria-label="Outils du tableau" className="flex items-center gap-1">
            {tools}
          </div>
        )}
      </div>
    </div>
  );
}
