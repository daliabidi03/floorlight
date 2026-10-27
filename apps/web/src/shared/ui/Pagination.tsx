import { ChevronLeft, ChevronRight } from "lucide-react";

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

/** Pagination d'une liste paginée par le serveur. */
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
        Page {page + 1} sur {pageCount} · {totalCount} {itemLabel}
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
          Précédente
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={page + 1 >= pageCount}
          onClick={() => {
            onPageChange(page + 1);
          }}
        >
          Suivante
          <ChevronRight size={16} aria-hidden="true" />
        </Button>
      </div>
    </nav>
  );
}
