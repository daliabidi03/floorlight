import { keepPreviousData } from "@tanstack/react-query";
import { useState } from "react";
import { useSearchParams } from "react-router";

import { usePortfolios } from "@/features/portfolios/hooks/usePortfolios";
import {
  type ExecutionHistoryItemResponse,
  type ListExecutionsSort,
  listExecutions,
  useListExecutions,
} from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";
import { downloadCsv } from "@/shared/lib/csv";
import { useToastStore } from "@/shared/ui/toast-store";

import { historyCsv } from "../utils/history-csv";
import {
  EXPORT_LIMIT,
  HISTORY_PAGE_SIZE,
  type HistoryFilters,
  searchFromView,
  toQueryParams,
  viewFromSearch,
} from "../utils/history-view";

/**
 * Historique des transactions (TRD-05) : la vue (filtres, tri, page) vit dans l'adresse ; le serveur
 * filtre, trie et découpe en pages. L'export CSV reprend tous les résultats des filtres.
 */
export function useExecutionHistory() {
  const [search, setSearch] = useSearchParams();
  const view = viewFromSearch(search);
  const result = useListExecutions(toQueryParams(view, view.page, HISTORY_PAGE_SIZE), {
    query: { placeholderData: keepPreviousData },
  });
  const { portfolios } = usePortfolios();
  const notify = useToastStore((state) => state.notify);
  const [isExporting, setIsExporting] = useState(false);
  const data = result.data?.status === 200 ? result.data.data : null;
  const totalCount = data?.totalCount ?? 0;
  const portfolioNames = new Map(
    (portfolios ?? []).map((portfolio) => [portfolio.id, portfolio.name]),
  );

  async function exportCsv() {
    setIsExporting(true);
    try {
      const response = await listExecutions(toQueryParams(view, 0, EXPORT_LIMIT));
      const items: ExecutionHistoryItemResponse[] = response.data.items;
      downloadCsv("historique-des-transactions.csv", historyCsv(items, portfolioNames));
      if (response.data.totalCount > items.length) {
        notify({
          tone: "info",
          title: "Export limité",
          description: `Les ${String(items.length)} premières transactions sont exportées, dans l'ordre du tableau : affinez les filtres pour le reste.`,
        });
      }
    } catch (error) {
      notify({ tone: "error", title: "Export impossible", description: toProblem(error).detail });
    } finally {
      setIsExporting(false);
    }
  }

  return {
    view,
    items: data?.items ?? [],
    totalCount,
    pageCount: Math.max(1, Math.ceil(totalCount / HISTORY_PAGE_SIZE)),
    portfolios: portfolios ?? [],
    portfolioNames,
    isLoading: result.isPending,
    error: result.error,
    retry: () => void result.refetch(),
    applyFilters: (filters: HistoryFilters) => {
      setSearch(searchFromView({ ...view, filters, page: 0 }));
    },
    sortBy: (sort: ListExecutionsSort) => {
      setSearch(
        searchFromView({
          ...view,
          sort,
          isAscending: view.sort === sort ? !view.isAscending : false,
          page: 0,
        }),
      );
    },
    setPage: (page: number) => {
      setSearch(searchFromView({ ...view, page }));
    },
    exportCsv,
    isExporting,
  };
}
