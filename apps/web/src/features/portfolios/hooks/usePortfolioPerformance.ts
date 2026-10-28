import { useGetPortfolioPerformance } from "@/shared/lib/api/generated/core-api";

/**
 * Performance du portefeuille (UI-05) : courbe et rendements calculés par le serveur à partir du
 * journal ; relue après chaque ordre (voir useRefreshAfterOrder).
 */
export function usePortfolioPerformance(portfolioId: string) {
  const query = useGetPortfolioPerformance(portfolioId);
  return {
    performance: query.data?.status === 200 ? query.data.data : null,
    isLoading: query.isPending,
    error: query.error,
    retry: () => void query.refetch(),
  };
}
