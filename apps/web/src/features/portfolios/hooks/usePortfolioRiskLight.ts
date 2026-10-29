import { useGetPortfolioRiskLight } from "@/shared/lib/api/generated/core-api";

/** Les cours bougent : le feu est remesuré chaque minute, et après chaque ordre. */
export const RISK_LIGHT_REFRESH_MS = 60_000;

/**
 * Feu de risque du portefeuille tel qu'il est (RSK-01, ADR-013 D7) : chaque limite mesurée par le
 * serveur sur la composition du moment ; relu après chaque ordre (voir useRefreshAfterOrder).
 */
export function usePortfolioRiskLight(portfolioId: string) {
  const query = useGetPortfolioRiskLight(portfolioId, {
    query: { refetchInterval: RISK_LIGHT_REFRESH_MS },
  });
  return {
    riskLight: query.data?.status === 200 ? query.data.data : null,
    isLoading: query.isPending,
    error: query.error,
    retry: () => void query.refetch(),
  };
}
