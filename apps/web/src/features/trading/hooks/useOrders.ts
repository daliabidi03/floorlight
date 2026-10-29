import { useQueryClient } from "@tanstack/react-query";

import {
  getGetPortfolioAllocationQueryKey,
  getGetPortfolioPerformanceQueryKey,
  getGetPortfolioQueryKey,
  getGetPortfolioRiskLightQueryKey,
  getGetPortfolioRiskQueryKey,
  getListExecutionsQueryKey,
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
import { toProblem } from "@/shared/lib/api/problem";
import { useToastStore } from "@/shared/ui/toast-store";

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
 * portefeuille, ses positions, sa répartition, son journal et son risque.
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
        getGetPortfolioAllocationQueryKey(portfolioId),
        getListPortfolioTransactionsQueryKey(portfolioId),
        getListProtectionsQueryKey({ portfolioId }),
        getGetPortfolioRiskQueryKey(portfolioId),
        getGetPortfolioRiskLightQueryKey(portfolioId),
        getGetPortfolioPerformanceQueryKey(portfolioId),
        // Historique des transactions (TRD-05), toutes pages et tous filtres confondus
        getListExecutionsQueryKey(),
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

/**
 * Annulation d'un ordre. Le message est donné ici, pas par le bouton : l'avis temps réel peut relire
 * la liste avant la réponse et retirer le bouton, dont les rappels ne seraient alors plus appelés.
 */
export function useCancelOrderAction() {
  const refresh = useRefreshAfterOrder();
  const notify = useToastStore((state) => state.notify);
  return useCancelOrder({
    mutation: {
      onSuccess: (response) => {
        notify({
          tone: "success",
          title: "Ordre annulé",
          description: `${response.data.symbol} : ce qui restait est annulé.`,
        });
        return refresh(response.data.portfolioId);
      },
      onError: (error) => {
        notify({
          tone: "error",
          title: "Annulation impossible",
          description: toProblem(error).detail,
        });
      },
    },
  });
}

export function useModifyOrderAction() {
  const refresh = useRefreshAfterOrder();
  return useModifyOrder({
    mutation: { onSuccess: (response) => refresh(response.data.portfolioId) },
  });
}
