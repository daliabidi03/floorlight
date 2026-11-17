import { keepPreviousData } from "@tanstack/react-query";
import { useState } from "react";
import { useSearchParams } from "react-router";

import { usePortfolios } from "@/features/portfolios/hooks/usePortfolios";
import {
  getExportExecutionsDictionaryUrl,
  getExportExecutionsUrl,
  type ListExecutionsSort,
  useListExecutions,
} from "@/shared/lib/api/generated/core-api";
import { fetchFileWithHeaders } from "@/shared/lib/api/http-client";
import { toProblem } from "@/shared/lib/api/problem";
import { downloadBlob } from "@/shared/lib/download";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { useToastStore } from "@/shared/ui/toast-store";

import {
  HISTORY_PAGE_SIZE,
  type HistoryFilters,
  searchFromView,
  toFilterParams,
  toQueryParams,
  viewFromSearch,
} from "../utils/history-view";

/** Le serveur écrit le fichier CSV, marque BOM comprise (EXT-147). */
const CSV_MEDIA_TYPE = "text/csv";

/**
 * Historique des transactions (TRD-05) : la vue (filtres, tri, page) vit dans l'adresse ; le serveur
 * filtre, trie et découpe en pages. L'export détaillé (EXT-147) est écrit par le serveur : tous les
 * résultats des filtres, dates dans le fuseau de l'utilisateur, et son dictionnaire des colonnes.
 */
export function useExecutionHistory() {
  const [search, setSearch] = useSearchParams();
  const view = viewFromSearch(search);
  const result = useListExecutions(toQueryParams(view, view.page, HISTORY_PAGE_SIZE), {
    query: { placeholderData: keepPreviousData },
  });
  const { portfolios } = usePortfolios();
  const notify = useToastStore((state) => state.notify);
  const timeZone = usePreferencesStore((state) => state.timezone);
  const [isExporting, setIsExporting] = useState(false);
  const data = result.data?.status === 200 ? result.data.data : null;
  const totalCount = data?.totalCount ?? 0;
  const portfolioNames = new Map(
    (portfolios ?? []).map((portfolio) => [portfolio.id, portfolio.name]),
  );

  async function exportCsv() {
    setIsExporting(true);
    try {
      const { file, headers } = await fetchFileWithHeaders(
        getExportExecutionsUrl({ ...toFilterParams(view), timeZone }),
        CSV_MEDIA_TYPE,
      );
      downloadBlob("historique-detaille-floorlight.csv", file);
      const exported = Number(headers.get("X-Export-Lines") ?? "0");
      const total = Number(headers.get("X-Export-Total") ?? "0");
      if (total > exported) {
        notify({
          tone: "info",
          title: "Export limité",
          description: `Les ${String(exported)} premières transactions sur ${String(total)} sont exportées, dans l'ordre du tableau : affinez les filtres pour le reste.`,
        });
      }
    } catch (error) {
      notify({ tone: "error", title: "Export impossible", description: toProblem(error).detail });
    } finally {
      setIsExporting(false);
    }
  }

  async function exportDictionary() {
    try {
      const file = await fetchFileWithHeaders(getExportExecutionsDictionaryUrl(), CSV_MEDIA_TYPE);
      downloadBlob("dictionnaire-historique-floorlight.csv", file.file);
    } catch (error) {
      notify({ tone: "error", title: "Export impossible", description: toProblem(error).detail });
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
    exportDictionary,
    isExporting,
  };
}
