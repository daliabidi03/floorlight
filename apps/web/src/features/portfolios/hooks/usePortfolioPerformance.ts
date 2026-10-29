import { useGetPortfolioPerformance } from "@/shared/lib/api/generated/core-api";

/**
 * Performance du portefeuille (UI-05) : courbe et rendements calculés par le serveur à partir du
 * journal ; relue après chaque ordre (voir useRefreshAfterOrder), et à intervalle régulier si
 * `refetchIntervalMs` est donné (variation du jour de l'en-tête du tableau de bord).
 */
export function usePortfolioPerformance(
  portfolioId: string,
  { refetchIntervalMs }: { refetchIntervalMs?: number } = {},
) {
  const query = useGetPortfolioPerformance(portfolioId, {
    query: refetchIntervalMs === undefined ? {} : { refetchInterval: refetchIntervalMs },
  });
  return {
    performance: query.data?.status === 200 ? query.data.data : null,
    isLoading: query.isPending,
    error: query.error,
    retry: () => void query.refetch(),
  };
}
