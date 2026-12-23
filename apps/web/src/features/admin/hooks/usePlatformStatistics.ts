import { keepPreviousData } from "@tanstack/react-query";
import { useState } from "react";

import {
  type GetPlatformStatisticsPopulation,
  useGetPlatformStatistics,
} from "@/shared/lib/api/generated/core-api";

import { hasNoActivity } from "../utils/statistics-text";
import { STATISTICS_REFRESH_INTERVAL_MS } from "./useClientPerformances";

export type StatisticsPeriod = "7" | "30" | "90";

/**
 * Statistiques globales (ADM-11) d'une période qui finit aujourd'hui, recalculées toutes les 15 s :
 * la journée en cours est calculée à la demande. Changer de période garde l'image précédente le
 * temps du calcul (pas de saut).
 */
export function usePlatformStatistics() {
  const [period, setPeriod] = useState<StatisticsPeriod>("30");
  const [chosen, setPopulation] = useState<GetPlatformStatisticsPopulation | null>(null);
  // Tant qu'aucun client réel n'a agi, la page s'ouvre sur les comptes de test, et le dit : jamais
  // un écran de zéros ; le choix de la personne l'emporte toujours (EXT-244)
  const real = useGetPlatformStatistics(
    { days: Number(period), population: "REAL" },
    { query: { enabled: chosen === null } },
  );
  const realData = real.data?.status === 200 ? real.data.data : null;
  const isFallback = chosen === null && realData !== null && hasNoActivity(realData);
  const population = chosen ?? (isFallback ? "TEST" : "REAL");
  const result = useGetPlatformStatistics(
    { days: Number(period), population },
    {
      query: { placeholderData: keepPreviousData, refetchInterval: STATISTICS_REFRESH_INTERVAL_MS },
    },
  );
  return {
    isFallback,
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
