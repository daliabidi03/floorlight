import { useListMyPortfolioRecommendations } from "@/shared/lib/api/generated/ai-service";
import { toProblem } from "@/shared/lib/api/problem";

/** Mes propositions de rééquilibrage (UI-09), de la plus récente à la plus ancienne. */
export function useMyRecommendations(isEnabled = true) {
  const query = useListMyPortfolioRecommendations({ query: { enabled: isEnabled } });
  return {
    recommendations: query.data?.status === 200 ? query.data.data : null,
    isLoading: isEnabled && query.isPending,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}
