import { Download, History, ScrollText } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";

import type { ExecutionHistoryItemResponse } from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";
import { useMediaQuery } from "@/shared/lib/use-media-query";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { ColumnPicker } from "@/shared/ui/ColumnPicker";
import { DataBadge } from "@/shared/ui/DataBadge";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Pagination } from "@/shared/ui/Pagination";
import { PhoneFolded } from "@/shared/ui/PhoneFolded";
import { Skeleton } from "@/shared/ui/Skeleton";
import { WorkspaceHeader } from "@/shared/ui/WorkspaceHeader";

import { useExecutionHistory } from "../hooks/useExecutionHistory";
import { useHistoryKpis } from "../hooks/useHistoryKpis";
import {
  ALL_HISTORY_COLUMNS,
  HISTORY_COLUMNS,
  TABLE_HISTORY_COLUMNS,
} from "../utils/history-columns";
import { hasFilters, NO_FILTERS } from "../utils/history-view";
import { ExecutionDetailPanel } from "./ExecutionDetailPanel";
import { ColumnDictionaryPanel } from "./ColumnDictionaryPanel";
import { HistoryFiltersBar } from "./HistoryFiltersBar";
import { HistoryCards } from "./HistoryCards";
import { HistoryKpis } from "./HistoryKpis";
import { HistoryTable } from "./HistoryTable";

/** Sous 1 024 px, des cartes : le tableau y coupait le montant. */
const CARDS_QUERY = "(max-width: 1023px)";

/**
 * Historique des transactions (TRD-05), en registre (EXT-229) : l'en-tête et ses deux actions
 * (export CSV avec les filtres, dictionnaire des colonnes dans un panneau) ; quatre chiffres qui
 * suivent les filtres ; les filtres sur une ligne ; le registre, trié par le serveur, paginé, à
 * en-tête collant.
 */
export function TransactionsPage() {
  const history = useExecutionHistory();
  const problem = history.error === null ? null : toProblem(history.error);
  const isFiltered = hasFilters(history.view.filters);
  const kpis = useHistoryKpis(history.view, history.totalCount, history.items);
  const [chosenColumns, setChosenColumns] = useState<string[] | null>(null);
  const hasCards = useMediaQuery(CARDS_QUERY);
  const visibleColumns = chosenColumns ?? [
    ...(hasCards ? ALL_HISTORY_COLUMNS : TABLE_HISTORY_COLUMNS),
  ];
  const [opened, setOpened] = useState<ExecutionHistoryItemResponse | null>(null);
  return (
    <div className="flex flex-col gap-6">
      <WorkspaceHeader
        trail={[{ label: "Mon capital" }, { label: "Historique" }]}
        icon={<History size={22} />}
        isCompact
        title="Historique des transactions"
        description={
          <>
            Chaque exécution de vos ordres, dans tous vos portefeuilles : prix obtenu, montant et
            frais dans la devise de cotation de l'instrument.
          </>
        }
        badges={<DataBadge kind="simulated-execution" />}
        actions={
          <>
            <ColumnDictionaryPanel />
            <Button
              variant="secondary"
              size="sm"
              icon={<Download size={16} aria-hidden="true" />}
              disabled={history.isExporting || history.totalCount === 0}
              onClick={() => {
                void history.exportCsv();
              }}
            >
              Exporter en CSV
            </Button>
          </>
        }
      />
      <HistoryKpis
        totalCount={history.totalCount}
        buyCount={kpis.buyCount}
        sellCount={kpis.sellCount}
        latest={kpis.latest}
        isFiltered={isFiltered}
        isLoading={history.isLoading}
      />
      {/* Les filtres dans le registre, au-dessus du tableau (EXT-243, partie C : le tableau dans le
      premier écran à 1 280 × 720) ; sur un téléphone, derrière un bouton */}
      {/* Le registre, ses filtres et son tableau : l'objet principal (EXT-243, partie C) */}
      <div className="min-w-0" data-primary>
        <Card title="Registre des exécutions" icon={<ScrollText size={18} />}>
          <div className="@container mb-3 border-b border-hairline pb-3">
            <PhoneFolded
              activeCount={
                Object.values(history.view.filters).filter((value) => value !== "").length
              }
            >
              <HistoryFiltersBar
                key={JSON.stringify(history.view.filters)}
                filters={history.view.filters}
                portfolios={history.portfolios}
                onApply={history.applyFilters}
              />
            </PhoneFolded>
          </div>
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
                {/* Le choix des colonnes visibles (EXT-231) */}
                <ColumnPicker
                  columns={[...HISTORY_COLUMNS]}
                  visibleColumns={visibleColumns}
                  onChange={setChosenColumns}
                />
              </div>
              {hasCards ? (
                <HistoryCards
                  items={history.items}
                  portfolioNames={history.portfolioNames}
                  visibleColumns={visibleColumns}
                  onOpen={setOpened}
                />
              ) : (
                <HistoryTable
                  items={history.items}
                  portfolioNames={history.portfolioNames}
                  sort={history.view.sort}
                  isAscending={history.view.isAscending}
                  onSort={history.sortBy}
                  visibleColumns={visibleColumns}
                  onOpen={setOpened}
                />
              )}
              <Pagination
                page={history.view.page}
                pageCount={history.pageCount}
                totalCount={history.totalCount}
                itemLabel="transactions"
                onPageChange={history.setPage}
              />
            </section>
          )}
        </Card>
      </div>
      <ExecutionDetailPanel
        item={opened}
        portfolioName={
          opened === null ? null : (history.portfolioNames.get(opened.portfolioId) ?? null)
        }
        onClose={() => {
          setOpened(null);
        }}
      />
    </div>
  );
}
