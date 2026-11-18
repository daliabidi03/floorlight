import { BookOpen, Download } from "lucide-react";
import { Link } from "react-router";

import { toProblem } from "@/shared/lib/api/problem";
import { Button } from "@/shared/ui/Button";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { DataBadge } from "@/shared/ui/DataBadge";
import { PageHeader } from "@/shared/ui/PageHeader";
import { PhoneFolded } from "@/shared/ui/PhoneFolded";
import { Pagination } from "@/shared/ui/Pagination";
import { Skeleton } from "@/shared/ui/Skeleton";

import { useExecutionHistory } from "../hooks/useExecutionHistory";
import { hasFilters, NO_FILTERS } from "../utils/history-view";
import { HistoryFiltersBar } from "./HistoryFiltersBar";
import { HistoryTable } from "./HistoryTable";

/**
 * Historique des transactions (TRD-05) : toutes les exécutions de l'utilisateur, à la main ou par
 * une protection, filtrables, triables, paginées et exportables en CSV.
 */
export function TransactionsPage() {
  const history = useExecutionHistory();
  const problem = history.error === null ? null : toProblem(history.error);
  const isFiltered = hasFilters(history.view.filters);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Historique des transactions"
        description={
          <>
            Chaque exécution de vos ordres, dans tous vos portefeuilles : prix obtenu, montant et
            frais dans la devise de cotation de l'instrument.
          </>
        }
        badges={<DataBadge kind="simulated" />}
      />
      {/* Sur un téléphone, les transactions d'abord : les filtres derrière un bouton */}
      <PhoneFolded
        activeCount={Object.values(history.view.filters).filter((value) => value !== "").length}
      >
        <HistoryFiltersBar
          key={JSON.stringify(history.view.filters)}
          filters={history.view.filters}
          portfolios={history.portfolios}
          onApply={history.applyFilters}
        />
      </PhoneFolded>
      {history.isLoading && (
        <div aria-busy="true">
          <Skeleton className="h-64 w-full" />
        </div>
      )}
      {problem !== null && (
        <ErrorState
          message={problem.detail}
          correlationId={problem.correlationId}
          onRetry={history.retry}
        />
      )}
      {!history.isLoading &&
        problem === null &&
        history.totalCount === 0 &&
        (isFiltered ? (
          <EmptyState
            title="Aucune transaction pour ces filtres"
            description="Élargissez la période ou retirez un filtre."
            action={
              <Button
                variant="secondary"
                onClick={() => {
                  history.applyFilters(NO_FILTERS);
                }}
              >
                Effacer les filtres
              </Button>
            }
          />
        ) : (
          <EmptyState
            title="Aucune transaction pour l'instant"
            description="Chaque ordre exécuté apparaîtra ici, avec son prix, son montant et ses frais."
            action={
              <Link to="/trade" className="font-medium text-accent-text underline">
                Passer un premier ordre
              </Link>
            }
          />
        ))}
      {!history.isLoading && problem === null && history.totalCount > 0 && (
        <section aria-label="Transactions" className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-text-muted">
              {history.totalCount === 1
                ? "1 transaction"
                : `${String(history.totalCount)} transactions`}
              {isFiltered && " pour ces filtres"}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="ghost"
                size="sm"
                icon={<BookOpen size={16} aria-hidden="true" />}
                onClick={() => {
                  void history.exportDictionary();
                }}
              >
                Dictionnaire des colonnes
              </Button>
              <Button
                variant="secondary"
                size="sm"
                icon={<Download size={16} aria-hidden="true" />}
                disabled={history.isExporting}
                onClick={() => {
                  void history.exportCsv();
                }}
              >
                Exporter en CSV
              </Button>
            </div>
          </div>
          <HistoryTable
            items={history.items}
            portfolioNames={history.portfolioNames}
            sort={history.view.sort}
            isAscending={history.view.isAscending}
            onSort={history.sortBy}
          />
          <Pagination
            page={history.view.page}
            pageCount={history.pageCount}
            totalCount={history.totalCount}
            itemLabel="transactions"
            onPageChange={history.setPage}
          />
        </section>
      )}
    </div>
  );
}
