import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import type { ReactNode } from "react";

import { classNames } from "@/shared/lib/class-names";
import type { GlossaryCode } from "@/shared/lib/glossary";
import type { TableSort } from "@/shared/lib/table-state";

import { InfoBubble } from "./InfoBubble";

export interface AdminTableColumn<Row> {
  key: string;
  header: string;
  /** Terme financier de l'en-tête : bulle « C'est quoi ? » à côté (EXT-08). */
  glossaryCode?: GlossaryCode;
  /** Chiffres et dates : alignés à droite, en police mono (docs/02 §6, règle 7). */
  isNumeric?: boolean;
  /** Clé de tri envoyée au serveur ; sans elle, la colonne ne se trie pas. */
  sortKey?: string;
  /** Sens du premier clic : décroissant pour une date (les plus récentes d'abord). */
  firstDirection?: TableSort["direction"];
  /** Toujours affichée : elle dit de quelle ligne il s'agit. */
  isRequired?: boolean;
  render: (row: Row) => ReactNode;
}

/** Lignes cochées pour une action groupée (EXT-27) ; la case d'en-tête coche toute la page. */
export interface AdminTableSelection<Row> {
  selectedIds: string[];
  onChange: (selectedIds: string[]) => void;
  /** Nom lu de la case d'une ligne, par exemple « Sélectionner Sami ». */
  rowLabel: (row: Row) => string;
  /** Nom lu de la case d'en-tête, par exemple « Sélectionner les 20 comptes de la page ». */
  pageLabel: string;
}

interface AdminTableProps<Row> {
  /** Titre du tableau, lu par les lecteurs d'écran. */
  caption: string;
  columns: AdminTableColumn<Row>[];
  /** Clés des colonnes choisies (`ColumnPicker`), dans l'ordre des colonnes. */
  visibleColumns: string[];
  rows: Row[];
  getRowId: (row: Row) => string;
  sort: TableSort | null;
  onSortChange: (sort: TableSort) => void;
  /** Ouvre le détail d'une ligne (panneau latéral) depuis sa première colonne. */
  onOpenRow?: (row: Row) => void;
  /** Contenu affiché quand il n'y a aucune ligne (souvent un `EmptyState`). */
  emptyState: ReactNode;
  /** Une nouvelle page se charge : la précédente reste affichée, annoncée occupée. */
  isRefreshing?: boolean;
  /** Cases à cocher en première colonne, pour les actions groupées. */
  selection?: AdminTableSelection<Row>;
}

const CHECKBOX = "size-5 accent-[var(--accent)]";

function SortIcon({ direction }: { direction: TableSort["direction"] | null }) {
  const Icon = direction === "ASC" ? ArrowUp : direction === "DESC" ? ArrowDown : ChevronsUpDown;
  return <Icon size={14} aria-hidden="true" />;
}

/**
 * Tableau dense de l'administration (refonte 2, ADR-022 D11) : en-tête fixe pendant le défilement,
 * colonnes choisies, tri par le serveur (sur toute la liste, pas seulement la page), première
 * colonne qui ouvre le détail. La pagination et l'export sont autour, pas dedans.
 */
export function AdminTable<Row>({
  caption,
  columns,
  visibleColumns,
  rows,
  getRowId,
  sort,
  onSortChange,
  onOpenRow,
  emptyState,
  isRefreshing = false,
  selection,
}: AdminTableProps<Row>) {
  const shown = columns.filter(
    (column) => column.isRequired === true || visibleColumns.includes(column.key),
  );
  if (rows.length === 0) {
    return <>{emptyState}</>;
  }
  const pageIds = rows.map(getRowId);
  const selectedOnPage = pageIds.filter((id) => selection?.selectedIds.includes(id) === true);
  const pageState =
    selectedOnPage.length === 0
      ? "none"
      : selectedOnPage.length === pageIds.length
        ? "all"
        : "some";
  return (
    // Positionnée : un texte pour lecteurs d'écran (sr-only, en absolu) d'une cellule reste dans la
    // zone qui défile, au lieu d'élargir la page (« Copier » du journal d'audit, 28/11/2026)
    <div
      aria-busy={isRefreshing}
      className="relative max-h-[70vh] overflow-auto rounded-card border border-border"
    >
      <table className="w-full border-collapse text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {selection !== undefined && (
              <th
                scope="col"
                className="sticky top-0 z-10 w-12 border-b border-border bg-surface-2 px-3 py-2"
              >
                <input
                  type="checkbox"
                  aria-label={selection.pageLabel}
                  className={CHECKBOX}
                  checked={pageState === "all"}
                  // Une partie de la page cochée : ni coché ni vide, annoncé « mixte »
                  ref={(input) => {
                    if (input !== null) {
                      input.indeterminate = pageState === "some";
                    }
                  }}
                  onChange={() => {
                    selection.onChange(
                      pageState === "all"
                        ? selection.selectedIds.filter((id) => !pageIds.includes(id))
                        : [...new Set([...selection.selectedIds, ...pageIds])],
                    );
                  }}
                />
              </th>
            )}
            {shown.map((column) => {
              const direction =
                sort !== null && sort.key === column.sortKey ? sort.direction : null;
              return (
                <th
                  key={column.key}
                  scope="col"
                  aria-sort={
                    direction === null
                      ? undefined
                      : direction === "ASC"
                        ? "ascending"
                        : "descending"
                  }
                  className={classNames(
                    "sticky top-0 z-10 border-b border-border bg-surface-2 px-3 py-2 font-medium whitespace-nowrap text-text-muted",
                    column.isNumeric === true ? "text-right" : "text-left",
                  )}
                >
                  <span className="inline-flex items-center gap-1">
                    {column.sortKey === undefined ? (
                      column.header
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          const key = column.sortKey ?? column.key;
                          onSortChange({
                            key,
                            direction:
                              direction === null
                                ? (column.firstDirection ?? "ASC")
                                : direction === "ASC"
                                  ? "DESC"
                                  : "ASC",
                          });
                        }}
                        className="inline-flex min-h-8 items-center gap-1 rounded-field hover:text-text"
                      >
                        {column.header}
                        <SortIcon direction={direction} />
                      </button>
                    )}
                    {column.glossaryCode !== undefined && (
                      <InfoBubble code={column.glossaryCode} label={column.header} />
                    )}
                  </span>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const rowId = getRowId(row);
            const isSelected = selection?.selectedIds.includes(rowId) === true;
            return (
              <tr
                key={rowId}
                className={classNames(
                  "border-b border-border last:border-b-0",
                  isSelected ? "bg-surface-2" : "",
                )}
              >
                {selection !== undefined && (
                  <td className="px-3 py-2 align-top">
                    <input
                      type="checkbox"
                      aria-label={selection.rowLabel(row)}
                      className={CHECKBOX}
                      checked={isSelected}
                      onChange={() => {
                        selection.onChange(
                          isSelected
                            ? selection.selectedIds.filter((id) => id !== rowId)
                            : [...selection.selectedIds, rowId],
                        );
                      }}
                    />
                  </td>
                )}
                {shown.map((column, index) => (
                  <td
                    key={column.key}
                    className={classNames(
                      "px-3 py-2 align-top",
                      column.isNumeric === true ? "text-right font-numeric tabular-nums" : "",
                    )}
                  >
                    {index === 0 && onOpenRow !== undefined ? (
                      <button
                        type="button"
                        onClick={() => {
                          onOpenRow(row);
                        }}
                        className="text-left font-medium text-text underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                      >
                        {column.render(row)}
                      </button>
                    ) : (
                      column.render(row)
                    )}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
