import { useQueryClient } from "@tanstack/react-query";

import {
  getGetPortfolioQueryKey,
  getListOrdersQueryKey,
  getListPortfolioPositionsQueryKey,
  getListPortfoliosQueryKey,
  getListPortfolioTransactionsQueryKey,
  useCancelOrder,
  useListOrders,
  useModifyOrder,
  usePlaceOrder,
  usePreviewOrder,
} from "@/shared/lib/api/generated/core-api";

/** Ordres d'un portefeuille, du plus récent au plus ancien (TRD-01). */
export function useOrders(portfolioId: string | null) {
  const query = useListOrders(
    { portfolioId: portfolioId ?? "" },
    { query: { enabled: portfolioId !== null } },
  );
  return {
    orders: query.data?.status === 200 ? query.data.data : null,
    isLoading: portfolioId !== null && query.isPending,
    error: query.error,
    retry: () => void query.refetch(),
  };
}

/**
 * Après un ordre (passé, exécuté, annulé), tout ce qui en dépend est relu : les ordres, le
 * portefeuille, ses positions et son journal.
 */
export function useRefreshAfterOrder() {
  const queryClient = useQueryClient();
  return (portfolioId: string) =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: getListOrdersQueryKey({ portfolioId }) }),
      queryClient.invalidateQueries({ queryKey: getListPortfoliosQueryKey() }),
      queryClient.invalidateQueries({ queryKey: getGetPortfolioQueryKey(portfolioId) }),
      queryClient.invalidateQueries({ queryKey: getListPortfolioPositionsQueryKey(portfolioId) }),
      queryClient.invalidateQueries({
        queryKey: getListPortfolioTransactionsQueryKey(portfolioId),
      }),
    ]);
}

export function usePlaceOrderAction() {
  const refresh = useRefreshAfterOrder();
  return usePlaceOrder({
    mutation: { onSuccess: (_, { data }) => refresh(data.portfolioId) },
  });
}

/** Estimation au prix du moment (rien n'est enregistré). */
export function useOrderPreview() {
  return usePreviewOrder();
}

export function useCancelOrderAction() {
  const refresh = useRefreshAfterOrder();
  return useCancelOrder({
    mutation: { onSuccess: (response) => refresh(response.data.portfolioId) },
  });
}

export function useModifyOrderAction() {
  const refresh = useRefreshAfterOrder();
  return useModifyOrder({
    mutation: { onSuccess: (response) => refresh(response.data.portfolioId) },
  });
}
