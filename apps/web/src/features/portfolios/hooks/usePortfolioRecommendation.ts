import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useState } from "react";

import {
  getGetLatestPortfolioRecommendationQueryKey,
  useGetLatestPortfolioRecommendation,
  useStartPortfolioRecommendation,
} from "@/shared/lib/api/generated/ai-service";
import { toProblem } from "@/shared/lib/api/problem";

/** La dernière proposition de rééquilibrage de ce portefeuille (IA-PRD-02). */
export function usePortfolioRecommendation(portfolioId: string) {
  const query = useGetLatestPortfolioRecommendation({ portfolioId });
  return {
    recommendation: query.data?.status === 200 ? query.data.data.recommendation : undefined,
    isLoading: query.isPending,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}

/** Demander une proposition : un calcul long, suivi par son job. */
export function useStartRecommendation(portfolioId: string) {
  const queryClient = useQueryClient();
  const [jobId, setJobId] = useState<string | null>(null);
  const mutation = useStartPortfolioRecommendation({
    mutation: {
      onSuccess: (response) => {
        if (response.status === 202) {
          setJobId(response.data.jobId);
        }
      },
    },
  });
  const refresh = useCallback(
    () =>
      void queryClient.invalidateQueries({
        queryKey: getGetLatestPortfolioRecommendationQueryKey({ portfolioId }),
      }),
    [queryClient, portfolioId],
  );
  return {
    start: () => {
      mutation.mutate({ data: { portfolioId } });
    },
    isStarting: mutation.isPending,
    problem: mutation.error === null ? null : toProblem(mutation.error),
    jobId,
    refresh,
  };
}
