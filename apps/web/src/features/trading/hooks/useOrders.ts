import { useQueryClient } from "@tanstack/react-query";

import {
  getGetPortfolioQueryKey,
  getListOrdersQueryKey,
  getListPortfolioPositionsQueryKey,
  getListPortfoliosQueryKey,
  getListPortfolioTransactionsQueryKey,
  getListProtectionsQueryKey,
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
 * Une relecture déjà en cours sert aussi au second avis du même changement : la réponse de l'action
 * et l'avis temps réel arrivent presque ensemble, une seule requête part (quota du gateway).
 */
const KEEP_RUNNING_REFETCH = { cancelRefetch: false };

/**
 * Après un ordre (passé, exécuté, annulé), tout ce qui en dépend est relu : les ordres, le
 * portefeuille, ses positions et son journal.
 */
export function useRefreshAfterOrder() {
  const queryClient = useQueryClient();
  return (portfolioId: string) =>
    Promise.all(
      [
        getListOrdersQueryKey({ portfolioId }),
        getListPortfoliosQueryKey(),
        getGetPortfolioQueryKey(portfolioId),
        getListPortfolioPositionsQueryKey(portfolioId),
        getListPortfolioTransactionsQueryKey(portfolioId),
        getListProtectionsQueryKey({ portfolioId }),
      ].map((queryKey) => queryClient.invalidateQueries({ queryKey }, KEEP_RUNNING_REFETCH)),
    );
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
