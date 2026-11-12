import { useGetWorldInflation } from "@/shared/lib/api/generated/market-engine";

/** L'inflation est publiée une fois par an et relevée chaque jour : relue chaque heure. */
const SLOW_REFRESH_MS = 3_600_000;

/** Dernière inflation de chaque pays, pour la carte du monde (ADR-022 D7). */
export function useWorldInflation() {
  const result = useGetWorldInflation({ query: { staleTime: SLOW_REFRESH_MS } });
  const response = result.data?.status === 200 ? result.data.data : null;
  return {
    inflation: response,
    isLoading: result.isPending,
    error: result.error,
    retry: () => void result.refetch(),
  };
}
