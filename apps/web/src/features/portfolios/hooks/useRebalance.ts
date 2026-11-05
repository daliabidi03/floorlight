import { useRefreshAfterOrder } from "@/features/trading/hooks/useOrders";
import { useApplyRebalance, usePreviewRebalance } from "@/shared/lib/api/generated/core-api";

/** Les ordres qu'un rééquilibrage passerait aux cours du moment : rien n'est envoyé. */
export function useRebalancePreview() {
  return usePreviewRebalance();
}

/** Passer les ordres d'un rééquilibrage, puis relire le portefeuille. */
export function useApplyRebalanceAction() {
  const refresh = useRefreshAfterOrder();
  return useApplyRebalance({
    mutation: { onSuccess: (_, { portfolioId }) => refresh(portfolioId) },
  });
}
