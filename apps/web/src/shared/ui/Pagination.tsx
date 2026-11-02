import { ChevronLeft, ChevronRight } from "lucide-react";

import { formatNumber } from "@/shared/i18n/format";

import { Button } from "./Button";

interface PaginationProps {
  /** Page courante, à partir de 0. */
  page: number;
  pageCount: number;
  totalCount: number;
  /** Ce que l'on compte, au pluriel (« comptes », « lignes »). */
  itemLabel: string;
  onPageChange: (page: number) => void;
}

/** Pagination d'une liste paginée par le serveur ; tient sur une ligne dès 320 px de large. */
export function Pagination({
  page,
  pageCount,
  totalCount,
  itemLabel,
  onPageChange,
}: PaginationProps) {
  return (
    <nav
      aria-label="Pagination"
      className="flex flex-wrap items-center justify-between gap-3 text-sm"
    >
      <p className="text-text-muted">
        Page {page + 1} sur {pageCount} · {formatNumber(totalCount, 0)} {itemLabel}
      </p>
      <div className="flex gap-2">
        <Button
          variant="secondary"
          size="sm"
          icon={<ChevronLeft size={16} aria-hidden="true" />}
          disabled={page === 0}
          onClick={() => {
            onPageChange(page - 1);
          }}
        >
          {/* Sur un téléphone, les flèches seules : le nom reste lu par les lecteurs d'écran */}
          <span className="max-sm:sr-only">Précédente</span>
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={page + 1 >= pageCount}
          onClick={() => {
            onPageChange(page + 1);
          }}
        >
          <span className="max-sm:sr-only">Suivante</span>
          <ChevronRight size={16} aria-hidden="true" />
        </Button>
      </div>
    </nav>
  );
}
