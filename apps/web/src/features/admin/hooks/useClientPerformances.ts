import { keepPreviousData } from "@tanstack/react-query";
import { useState } from "react";

import {
  type ClientPerformanceResponse,
  type ListClientPerformancesParams,
  type ListClientPerformancesPopulation,
  type ListClientPerformancesSort,
  useGetClientPerformance,
  useListClientPerformances,
} from "@/shared/lib/api/generated/core-api";

export const CLIENT_PERFORMANCE_PAGE_SIZE = 20;
/** Les cours bougent : la liste est recalculée toutes les 15 secondes tant que l'écran est ouvert. */
export const STATISTICS_REFRESH_INTERVAL_MS = 15_000;

export interface ClientPerformanceFilters {
  population: ListClientPerformancesPopulation;
  query: string;
  sort: ListClientPerformancesSort;
}

export const DEFAULT_CLIENT_FILTERS: ClientPerformanceFilters = {
  population: "REAL",
  query: "",
  sort: "RETURN_DESC",
};

function toParams(filters: ClientPerformanceFilters, page: number): ListClientPerformancesParams {
  return {
    population: filters.population,
    sort: filters.sort,
    page,
    size: CLIENT_PERFORMANCE_PAGE_SIZE,
    ...(filters.query.trim() === "" ? {} : { query: filters.query.trim() }),
  };
}

/**
 * Les clients et leurs performances (ADM-09), triés et paginés par le serveur ; changer un filtre
 * revient à la page 1.
 */
export function useClientPerformances() {
  const [filters, setFiltersState] = useState(DEFAULT_CLIENT_FILTERS);
  const [page, setPage] = useState(0);
  const result = useListClientPerformances(toParams(filters, page), {
    query: { placeholderData: keepPreviousData, refetchInterval: STATISTICS_REFRESH_INTERVAL_MS },
  });
  const data = result.data?.status === 200 ? result.data.data : null;
  const clients: ClientPerformanceResponse[] = data?.items ?? [];
  const totalCount = data?.totalCount ?? 0;
  return {
    filters,
    setFilters: (next: ClientPerformanceFilters) => {
      setFiltersState(next);
      setPage(0);
    },
    page,
    pageCount: Math.max(1, Math.ceil(totalCount / CLIENT_PERFORMANCE_PAGE_SIZE)),
    setPage,
    clients,
    totalCount,
    overview: data?.overview ?? null,
    computedAt: data?.computedAt ?? null,
    isLoading: result.isPending,
    error: result.error,
    retry: () => void result.refetch(),
  };
}

/** Un client et chacun de ses portefeuilles, lus quand sa fenêtre s'ouvre. */
export function useClientPerformance(clientId: string | null) {
  const result = useGetClientPerformance(clientId ?? "", {
    query: { enabled: clientId !== null, refetchInterval: STATISTICS_REFRESH_INTERVAL_MS },
  });
  return {
    detail: result.data?.status === 200 ? result.data.data : null,
    isLoading: clientId !== null && result.isPending,
    error: result.error,
    retry: () => void result.refetch(),
  };
}
