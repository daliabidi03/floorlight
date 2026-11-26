import { keepPreviousData } from "@tanstack/react-query";
import { useState } from "react";

import {
  type GetArenaStatisticsPopulation,
  useGetArenaStatistics,
} from "@/shared/lib/api/generated/core-api";

import { STATISTICS_REFRESH_INTERVAL_MS } from "./useClientPerformances";
import type { StatisticsPeriod } from "./usePlatformStatistics";

/**
 * Statistiques de l'Arène (ADM-11, ADR-026 D8) : concours, inscriptions et défis d'une période qui
 * finit aujourd'hui, relus toutes les 15 s comme la vue d'ensemble ; changer de filtre garde
 * l'image précédente le temps du calcul.
 */
export function useArenaStatistics() {
  const [period, setPeriod] = useState<StatisticsPeriod>("30");
  const [population, setPopulation] = useState<GetArenaStatisticsPopulation>("REAL");
  const result = useGetArenaStatistics(
    { days: Number(period), population },
    {
      query: { placeholderData: keepPreviousData, refetchInterval: STATISTICS_REFRESH_INTERVAL_MS },
    },
  );
  return {
    period,
    setPeriod,
    population,
    setPopulation,
    statistics: result.data?.status === 200 ? result.data.data : null,
    isLoading: result.isPending,
    isRefreshing: result.isPlaceholderData,
    error: result.error,
    retry: () => void result.refetch(),
  };
}
