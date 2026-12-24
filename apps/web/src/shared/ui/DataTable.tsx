import {
  ArrowDown,
  ArrowUp,
  ChevronsUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
} from "lucide-react";
import { type ReactNode, useMemo, useRef, useState } from "react";

import { classNames } from "@/shared/lib/class-names";
import { type CsvColumn, downloadCsv, toCsv } from "@/shared/lib/csv";
import type { GlossaryCode } from "@/shared/lib/glossary";
import { useMediaQuery } from "@/shared/lib/use-media-query";
import { edgeShadowOf, hiddenSideOf, useScrollEdges } from "@/shared/lib/use-scroll-edges";

import { Button } from "./Button";
import { DataTableCards } from "./DataTableCards";
import { InfoBubble } from "./InfoBubble";

export interface DataTableColumn<Row> {
  key: string;
  header: string;
  /** Terme financier de l'en-tête : bulle « C'est quoi ? » à côté (EXT-08). */
  glossaryCode?: GlossaryCode;
  /** Chiffres : alignés à droite, en police mono (docs/02 §6, règle 7). */
  isNumeric?: boolean;
  /**
   * Un titre de colonne de chiffres long (le nom d'une stratégie) : il passe à la ligne, dans une
   * colonne d'au moins 6 rem, au lieu d'élargir le tableau (EXT-236-R2).
   */
  isHeaderWrapped?: boolean;
  /** Une phrase : sur téléphone, elle passe sous son libellé, alignée à gauche. */
  isSentence?: boolean;
  render: (row: Row) => ReactNode;
  /** Valeur utilisée pour trier ; la colonne n'est pas triable si elle est absente. */
  sortValue?: (row: Row) => string | number;
  /** Texte exporté en CSV ; la colonne n'est pas exportée si elle est absente. */
  csvValue?: (row: Row) => string;
}

interface DataTableProps<Row> {
  /**
   * L'ordre dans lequel l'écran donne ses lignes, marqué sur sa colonne (flèche et aria-sort) :
   * sans lui, un tableau déjà trié ne disait pas par quoi (EXT-241, partie D).
   */
  initialSort?: SortState | null;
  /** Titre du tableau, lu par les lecteurs d'écran. */
  caption: string;
  columns: DataTableColumn<Row>[];
  rows: Row[];
  getRowId: (row: Row) => string;
  /** Contenu affiché quand il n'y a aucune ligne (souvent un <EmptyState>). */
  emptyState: ReactNode;
  pageSize?: number;
  /** Nom du fichier CSV ; pas de bouton d'export s'il est absent. */
  csvFileName?: string;
  /**
   * Colonnes exportées en CSV sans être affichées : des champs séparés pour un tableur (devise,
   * dates de début et de fin) que l'écran regroupe dans une seule cellule.
   */
  csvOnlyColumns?: CsvColumn<Row>[];
  /**
   * Sur un téléphone, une carte par ligne au lieu d'un tableau qui sort de l'écran : la première
   * colonne en titre, les autres en libellé et valeur (décision du 04/11/2026).
   */
  hasCardsOnPhone?: boolean;
  /** Cellules resserrées, pour un tableau dans une colonne étroite (journal des ordres, EXT-232). */
  isDense?: boolean;
  /**
   * La première colonne (les libellés) reste en place quand le tableau défile de côté : chaque
   * chiffre visible garde son libellé (EXT-236-R2).
   */
  hasStickyFirstColumn?: boolean;
  /**
   * La ligne choisie (l'analyse ouverte à côté, EXT-236-R2) : un fond plus clair sur toute la
   * ligne, colonne figée comprise, et un filet vert collé au bord gauche du tableau (EXT-241,
   * partie D : posé dans la cellule par l'écran, il flottait dans sa marge intérieure).
   */
  selectedRowId?: string | null;
}

/**
 * Le bord gauche de la première cellule : le filet de la ligne choisie, et le trait qui sépare
 * la colonne figée des colonnes qui défilent. Une seule ombre, sinon l'une effacerait l'autre.
 */
function firstCellEdgeOf(isSelected: boolean, hasStickyFirstColumn: boolean): string | false {
  if (isSelected) {
    return hasStickyFirstColumn
      ? "shadow-[inset_2px_0_0_var(--gain),1px_0_0_var(--border)]"
      : "shadow-[inset_2px_0_0_var(--gain)]";
  }
  return hasStickyFirstColumn && "shadow-[1px_0_0_var(--border)]";
}

/**
 * Une phrase garde 16 rem au moins : dans un tableau étroit, elle passait à un mot par ligne et
 * chaque ligne prenait huit lignes de haut. Le tableau défile alors de côté, son ombre de bord le
 * signale (EXT-241, partie D).
 */
function sentenceWidthOf<Row>(column: DataTableColumn<Row>): string | false {
  return column.isSentence === true && "min-w-64";
}

export type SortDirection = "ascending" | "descending";

export interface SortState {
  key: string;
  direction: SortDirection;
}

const DEFAULT_PAGE_SIZE = 10;
/** Sous cette largeur, un tableau de plusieurs colonnes sort de l'écran. */
const PHONE_QUERY = "(max-width: 639px)";

function compareValues(first: string | number, second: string | number): number {
  if (typeof first === "number" && typeof second === "number") {
    return first - second;
  }
  return String(first).localeCompare(String(second), "fr", { numeric: true });
}

function SortIcon({ direction }: { direction: SortDirection | undefined }) {
  const Icon =
    direction === "ascending" ? ArrowUp : direction === "descending" ? ArrowDown : ChevronsUpDown;
  return <Icon size={14} aria-hidden="true" />;
}

/** Tableau de données : tri, pagination, en-tête fixe, export CSV, état vide. */
export function DataTable<Row>({
  caption,
  columns,
  rows,
  getRowId,
  emptyState,
  pageSize = DEFAULT_PAGE_SIZE,
  csvFileName,
  csvOnlyColumns = [],
  hasCardsOnPhone = false,
  isDense = false,
  hasStickyFirstColumn = false,
  selectedRowId = null,
  initialSort = null,
}: DataTableProps<Row>) {
  const isPhone = useMediaQuery(PHONE_QUERY);
  const [sort, setSort] = useState<SortState | null>(initialSort);
  const scrollZone = useRef<HTMLDivElement>(null);
  const [requestedPage, setRequestedPage] = useState(0);

  const sortedRows = useMemo(() => {
    const sortValue = columns.find((column) => column.key === sort?.key)?.sortValue;
    if (sort === null || sortValue === undefined) {
      return rows;
    }
    const sign = sort.direction === "ascending" ? 1 : -1;
    return [...rows].sort(
      (first, second) => sign * compareValues(sortValue(first), sortValue(second)),
    );
  }, [rows, columns, sort]);

  // Une colonne cachée à droite ou à gauche se devine à une ombre au bord (relecture à 768 px) ;
  // relue quand les lignes, la page, le tri ou la présentation changent
  const edges = useScrollEdges(
    scrollZone,
    `${String(rows.length)}:${String(requestedPage)}:${sort?.key ?? ""}:${String(isPhone)}`,
  );

  if (rows.length === 0) {
    return <>{emptyState}</>;
  }

  const pageCount = Math.ceil(sortedRows.length / pageSize);
  const page = Math.min(requestedPage, pageCount - 1);
  const visibleRows = sortedRows.slice(page * pageSize, (page + 1) * pageSize);
  const exportableColumns = columns.filter((column) => column.csvValue !== undefined);

  function toggleSort(key: string) {
    setSort((current) =>
      current?.key === key && current.direction === "ascending"
        ? { key, direction: "descending" }
        : { key, direction: "ascending" },
    );
  }

  function exportCsv(fileName: string) {
    const csvColumns = exportableColumns.map((column) => ({
      header: column.header,
      value: (row: Row) => column.csvValue?.(row) ?? "",
    }));
    downloadCsv(fileName, toCsv([...csvColumns, ...csvOnlyColumns], sortedRows));
  }

  return (
    <div className="flex flex-col gap-3">
      {hasCardsOnPhone && isPhone ? (
        <DataTableCards
          caption={caption}
          columns={columns}
          rows={visibleRows}
          getRowId={getRowId}
        />
      ) : (
        <>
          {/* Positionnée : un texte pour lecteurs d'écran (sr-only, en absolu) reste dans la zone qui défile.
          Atteignable au clavier : un tableau sans lien ni bouton doit pouvoir défiler aux flèches
          (WCAG 2.1.1). Un groupe, pas un repère : la carte qui l'entoure porte souvent le même nom. */}
          <div
            ref={scrollZone}
            role="group"
            aria-label={caption}
            tabIndex={0}
            data-hidden-columns={hiddenSideOf(edges)}
            className={classNames(
              "relative max-h-[28rem] overflow-auto rounded-card border border-border",
              edgeShadowOf(edges),
            )}
          >
            <table className="w-full border-collapse text-sm">
              <caption className="sr-only">{caption}</caption>
              <thead>
                <tr>
                  {columns.map((column, columnIndex) => {
                    const direction = sort?.key === column.key ? sort.direction : undefined;
                    return (
                      <th
                        key={column.key}
                        scope="col"
                        aria-sort={
                          column.sortValue === undefined ? undefined : (direction ?? "none")
                        }
                        className={classNames(
                          "sticky top-0 border-b border-border bg-surface-2 py-2 font-medium text-text-muted",
                          isDense ? "px-2" : "px-4",
                          // Un titre de colonne de chiffres est court : il ne se coupe jamais, sauf
                          // s'il est long par nature (le nom d'une stratégie)
                          column.isNumeric === true
                            ? column.isHeaderWrapped === true
                              ? "min-w-24 text-right"
                              : "text-right whitespace-nowrap"
                            : // Un titre de colonne de texte tient sur une ligne : le tableau défile
                              // plutôt que de doubler la hauteur de son en-tête (EXT-241, partie D)
                              "text-left whitespace-nowrap",
                          sentenceWidthOf(column),
                          hasStickyFirstColumn && columnIndex === 0 && "left-0 z-20",
                        )}
                      >
                        <span className="inline-flex items-center gap-1">
                          {column.sortValue === undefined ? (
                            column.header
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                toggleSort(column.key);
                              }}
                              className="inline-flex min-h-(--control-sm) items-center gap-1 hover:text-text"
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
                {visibleRows.map((row) => {
                  const isSelected = selectedRowId !== null && getRowId(row) === selectedRowId;
                  return (
                    <tr
                      key={getRowId(row)}
                      data-selected={isSelected ? "" : undefined}
                      className={classNames(
                        "border-b border-border last:border-b-0 hover:bg-surface-2",
                        isSelected && "bg-surface-2",
                      )}
                    >
                      {columns.map((column, columnIndex) => (
                        <td
                          key={column.key}
                          className={classNames(
                            "text-text",
                            // Un tableau dense : des lignes de 36 px autour d'un bouton de 32 (EXT-242)
                            isDense ? "px-2 py-0.5" : "px-4 py-2",
                            column.isNumeric === true ? "text-right font-numeric" : "text-left",
                            sentenceWidthOf(column),
                            hasStickyFirstColumn && columnIndex === 0 && "sticky left-0 z-10",
                            hasStickyFirstColumn &&
                              columnIndex === 0 &&
                              (isSelected ? "bg-surface-2" : "bg-surface-1"),
                            columnIndex === 0 && firstCellEdgeOf(isSelected, hasStickyFirstColumn),
                          )}
                        >
                          {column.render(row)}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-text-muted">
        {csvFileName !== undefined && exportableColumns.length > 0 ? (
          <Button
            variant="secondary"
            size="sm"
            icon={<Download size={16} aria-hidden="true" />}
            onClick={() => {
              exportCsv(csvFileName);
            }}
          >
            Exporter en CSV
          </Button>
        ) : (
          <span />
        )}
        {pageCount > 1 && (
          <nav aria-label={`Pages du tableau ${caption}`} className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              aria-label="Page précédente"
              disabled={page === 0}
              onClick={() => {
                setRequestedPage(page - 1);
              }}
            >
              <ChevronLeft size={16} aria-hidden="true" />
            </Button>
            <span aria-live="polite">
              Page {page + 1} sur {pageCount}
            </span>
            <Button
              variant="ghost"
              size="sm"
              aria-label="Page suivante"
              disabled={page === pageCount - 1}
              onClick={() => {
                setRequestedPage(page + 1);
              }}
            >
              <ChevronRight size={16} aria-hidden="true" />
            </Button>
          </nav>
        )}
      </div>
    </div>
  );
}
