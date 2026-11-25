import { keepPreviousData } from "@tanstack/react-query";
import { useState } from "react";

import {
  type GetPlatformStatisticsPopulation,
  useGetPlatformStatistics,
} from "@/shared/lib/api/generated/core-api";

import { STATISTICS_REFRESH_INTERVAL_MS } from "./useClientPerformances";

export type StatisticsPeriod = "7" | "30" | "90";

/**
 * Statistiques globales (ADM-11) d'une période qui finit aujourd'hui, recalculées toutes les 15 s :
 * la journée en cours est calculée à la demande. Changer de période garde l'image précédente le
 * temps du calcul (pas de saut).
 */
export function usePlatformStatistics() {
  const [period, setPeriod] = useState<StatisticsPeriod>("30");
  const [population, setPopulation] = useState<GetPlatformStatisticsPopulation>("REAL");
  const result = useGetPlatformStatistics(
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
