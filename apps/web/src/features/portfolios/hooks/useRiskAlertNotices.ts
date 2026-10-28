import { useEffect } from "react";

import { subscribeRealtime } from "@/shared/lib/realtime/realtime-client";
import { useToastStore } from "@/shared/ui/toast-store";

import { parseRiskMessage } from "../utils/risk-message";

/**
 * Nouvelles alertes de risque (RSK-04), où que l'on soit dans l'application : le marché peut faire
 * dépasser une limite pendant que le client regarde un autre écran.
 */
export function useRiskAlertNotices(isEnabled: boolean): void {
  const notify = useToastStore((state) => state.notify);
  useEffect(() => {
    if (!isEnabled) {
      return undefined;
    }
    return subscribeRealtime("/user/queue/risk", (body) => {
      const message = parseRiskMessage(body);
      const count = message?.kind === "ALERT" ? (message.newAlerts ?? 0) : 0;
      if (count > 0) {
        notify({
          tone: "warning",
          title:
            count === 1
              ? "Nouvelle alerte de risque"
              : `${String(count)} nouvelles alertes de risque`,
          description:
            "Une limite de l'un de vos portefeuilles est dépassée : le détail est dans la carte « Alertes de risque » du portefeuille.",
        });
      }
    });
  }, [isEnabled, notify]);
}
