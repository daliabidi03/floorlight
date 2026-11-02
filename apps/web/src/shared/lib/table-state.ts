import { useState } from "react";
import { z } from "zod";

/** Tri d'un tableau par le serveur. */
export interface TableSort {
  key: string;
  direction: "ASC" | "DESC";
}

/** Ce qu'une vue enregistrée garde d'un écran : filtres, tri, colonnes (ADR-022 D11). */
export interface TableView<Filters> {
  filters: Filters;
  sort: TableSort;
  columns: string[];
}

const SORT_SCHEMA = z.object({ key: z.string().max(40), direction: z.enum(["ASC", "DESC"]) });

/**
 * Relit une vue enregistrée : un état qui ne correspond plus à l'écran (colonne retirée, filtre
 * renommé) est refusé plutôt qu'appliqué à moitié.
 */
export function parseTableView<Filters>(
  state: unknown,
  filtersSchema: z.ZodType<Filters>,
): TableView<Filters> | null {
  const parsed = z
    .object({
      filters: filtersSchema,
      sort: SORT_SCHEMA,
      columns: z.array(z.string().max(40)).max(30),
    })
    .safeParse(state);
  return parsed.success ? parsed.data : null;
}

/**
 * État d'un tableau de l'administration : filtres, tri, colonnes, page. Un nouveau filtre ou un
 * nouveau tri ramène à la première page.
 */
export function useTableState<Filters>(initial: TableView<Filters>) {
  const [view, setView] = useState<TableView<Filters>>(initial);
  const [page, setPage] = useState(0);
  return {
    filters: view.filters,
    sort: view.sort,
    columns: view.columns,
    page,
    setPage,
    setFilters: (filters: Filters) => {
      setView((current) => ({ ...current, filters }));
      setPage(0);
    },
    setSort: (sort: TableSort) => {
      setView((current) => ({ ...current, sort }));
      setPage(0);
    },
    setColumns: (columns: string[]) => {
      setView((current) => ({ ...current, columns }));
    },
    /** L'état à enregistrer sous un nom. */
    view,
    /** Applique une vue enregistrée, ou revient à l'état de départ. */
    apply: (next: TableView<Filters>) => {
      setView(next);
      setPage(0);
    },
  };
}
