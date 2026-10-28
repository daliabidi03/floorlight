import { useGetPortfolioRisk } from "@/shared/lib/api/generated/core-api";

/**
 * Indicateurs de risque du portefeuille (RSK-02, UI-08), calculés par le serveur sur la composition
 * du moment ; relus après chaque ordre (voir useRefreshAfterOrder).
 */
export function usePortfolioRisk(portfolioId: string) {
  const query = useGetPortfolioRisk(portfolioId);
  return {
    risk: query.data?.status === 200 ? query.data.data : null,
    isLoading: query.isPending,
    error: query.error,
    retry: () => void query.refetch(),
  };
}
