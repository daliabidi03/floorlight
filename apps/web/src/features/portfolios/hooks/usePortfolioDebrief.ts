import { useGetPortfolioDebrief } from "@/shared/lib/api/generated/core-api";

/** Le coach de débriefing (EXT-03) : les dernières positions fermées et les habitudes lues. */
export function usePortfolioDebrief(portfolioId: string) {
  const query = useGetPortfolioDebrief(portfolioId);
  return {
    debrief: query.data?.status === 200 ? query.data.data : null,
    isLoading: query.isPending,
    error: query.error,
    retry: () => void query.refetch(),
  };
}
