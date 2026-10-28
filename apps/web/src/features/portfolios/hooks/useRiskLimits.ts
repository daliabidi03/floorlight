import { useQueryClient } from "@tanstack/react-query";

import {
  getGetPortfolioRiskQueryKey,
  getGetRiskLimitsQueryKey,
  useGetRiskLimits,
  useReplaceRiskLimits,
} from "@/shared/lib/api/generated/core-api";

/** Limites de risque du portefeuille (RSK-03), celles de la plateforme comprises. */
export function useRiskLimits(portfolioId: string) {
  const query = useGetRiskLimits(portfolioId);
  return {
    limits: query.data?.status === 200 ? query.data.data : null,
    isLoading: query.isPending,
    error: query.error,
    retry: () => void query.refetch(),
  };
}

/** Remplace les limites ; la liste et le risque du portefeuille sont relus. */
export function useReplaceRiskLimitsAction() {
  const queryClient = useQueryClient();
  return useReplaceRiskLimits({
    mutation: {
      onSuccess: (_, { portfolioId }) =>
        Promise.all([
          queryClient.invalidateQueries({ queryKey: getGetRiskLimitsQueryKey(portfolioId) }),
          queryClient.invalidateQueries({ queryKey: getGetPortfolioRiskQueryKey(portfolioId) }),
        ]),
    },
  });
}
