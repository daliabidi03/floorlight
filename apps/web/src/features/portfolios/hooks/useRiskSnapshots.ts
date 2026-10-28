import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import {
  getListRiskSnapshotsQueryKey,
  useListRiskSnapshots,
} from "@/shared/lib/api/generated/core-api";
import { subscribeRealtime } from "@/shared/lib/realtime/realtime-client";

import { parseRiskMessage } from "../utils/risk-message";

/**
 * Effet des dernières exécutions sur le risque (RSK-04) : le serveur mesure chaque exécution juste
 * après sa validation, puis l'annonce sur /user/queue/risk ; la liste est alors relue.
 */
export function useRiskSnapshots(portfolioId: string) {
  const queryClient = useQueryClient();
  const query = useListRiskSnapshots(portfolioId);
  useEffect(
    () =>
      subscribeRealtime("/user/queue/risk", (body) => {
        const message = parseRiskMessage(body);
        if (message?.kind === "REVIEW" && message.portfolioId === portfolioId) {
          void queryClient.invalidateQueries({
            queryKey: getListRiskSnapshotsQueryKey(portfolioId),
          });
        }
      }),
    [portfolioId, queryClient],
  );
  return {
    snapshots: query.data?.status === 200 ? query.data.data.snapshots : null,
    isLoading: query.isPending,
    error: query.error,
    retry: () => void query.refetch(),
  };
}
