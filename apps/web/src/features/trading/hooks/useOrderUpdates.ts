import { useEffect } from "react";

import { subscribeRealtime } from "@/shared/lib/realtime/realtime-client";

import { parseOrderMessage } from "../utils/order-message";
import { useRefreshAfterOrder } from "./useOrders";

/**
 * Exécutions en temps réel (TRD-03) : chaque ordre exécuté, refusé, annulé ou expiré, même en
 * arrière-plan (limite atteinte, place qui ouvre), fait relire le portefeuille concerné.
 */
export function useOrderUpdates(isEnabled: boolean): void {
  const refresh = useRefreshAfterOrder();
  useEffect(() => {
    if (!isEnabled) {
      return undefined;
    }
    return subscribeRealtime("/user/queue/orders", (body) => {
      const update = parseOrderMessage(body);
      if (update !== null) {
        void refresh(update.portfolioId);
      }
    });
  }, [isEnabled, refresh]);
}
