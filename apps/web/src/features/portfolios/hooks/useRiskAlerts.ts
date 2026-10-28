import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import {
  getListRiskAlertsQueryKey,
  useAcknowledgeRiskAlert,
  useListRiskAlerts,
} from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";
import { subscribeRealtime } from "@/shared/lib/realtime/realtime-client";
import { useToastStore } from "@/shared/ui/toast-store";

import { parseRiskMessage } from "../utils/risk-message";

/**
 * Alertes de risque du portefeuille (RSK-04) : relues dès que le serveur annonce qu'une alerte
 * s'est ouverte ou refermée (/user/queue/risk).
 */
export function useRiskAlerts(portfolioId: string) {
  const queryClient = useQueryClient();
  const query = useListRiskAlerts(portfolioId);
  useEffect(
    () =>
      subscribeRealtime("/user/queue/risk", (body) => {
        const message = parseRiskMessage(body);
        if (message?.kind === "ALERT" && message.portfolioId === portfolioId) {
          void queryClient.invalidateQueries({ queryKey: getListRiskAlertsQueryKey(portfolioId) });
        }
      }),
    [portfolioId, queryClient],
  );
  return {
    alerts: query.data?.status === 200 ? query.data.data.alerts : null,
    isLoading: query.isPending,
    error: query.error,
    retry: () => void query.refetch(),
  };
}

/** « Marquer comme lue » : l'alerte reste ouverte tant que la limite est dépassée. */
export function useAcknowledgeRiskAlertAction() {
  const queryClient = useQueryClient();
  const notify = useToastStore((state) => state.notify);
  return useAcknowledgeRiskAlert({
    mutation: {
      onSuccess: (_, { portfolioId }) =>
        queryClient.invalidateQueries({ queryKey: getListRiskAlertsQueryKey(portfolioId) }),
      onError: (error) => {
        notify({
          tone: "error",
          title: "Alerte non marquée comme lue",
          description: toProblem(error).detail,
        });
      },
    },
  });
}
