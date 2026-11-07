import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";

import type { SortColumn } from "@/shared/lib/api/generated/market-engine";

import { type CatalogueSort, nextSort } from "../utils/catalogue-query";

const ICON_SIZE = 14;

interface SortHeaderProps {
  label: string;
  column: SortColumn;
  sort: CatalogueSort | null;
  onChange: (sort: CatalogueSort | null) => void;
}

/** Le sens du tri d'une colonne, tel qu'un lecteur d'écran doit le lire. */
export function ariaSortOf(
  sort: CatalogueSort | null,
  column: SortColumn,
): "ascending" | "descending" | "none" {
  if (sort?.column !== column) {
    return "none";
  }
  return sort.direction === "ASC" ? "ascending" : "descending";
}

function directionText(sort: CatalogueSort | null, column: SortColumn): string {
  const next = nextSort(sort, column);
  if (next === null) {
    return "retirer le tri";
  }
  return next.direction === "ASC" ? "trier par ordre croissant" : "trier par ordre décroissant";
}

/** Le titre d'une colonne triable : chaque clic passe au sens suivant (EXT-22). */
export function SortHeader({ label, column, sort, onChange }: SortHeaderProps) {
  const isActive = sort?.column === column;
  const Icon = !isActive ? ChevronsUpDown : sort.direction === "ASC" ? ArrowUp : ArrowDown;
  return (
    <button
      type="button"
      aria-label={`${label} : ${directionText(sort, column)}`}
      onClick={() => {
        onChange(nextSort(sort, column));
      }}
      className={`inline-flex min-h-10 items-center gap-1 rounded-field hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${isActive ? "text-text" : ""}`}
    >
      {label}
      <Icon size={ICON_SIZE} aria-hidden="true" className={isActive ? "" : "opacity-60"} />
    </button>
  );
}
