import { useQueryClient } from "@tanstack/react-query";

import {
  getListPairsBacktestsQueryKey,
  type PairsBacktestCreateRequest,
  useStartPairsBacktest as useStartPairsBacktestMutation,
} from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";

/**
 * Lancer un backtest de paires : le serveur vérifie la demande puis répond tout de suite avec le
 * job (202) ; `onStarted` reçoit son identifiant. Un refus (devises, seuils…) est expliqué.
 */
export function useStartPairsBacktest(onStarted: (jobId: string) => void) {
  const queryClient = useQueryClient();
  const mutation = useStartPairsBacktestMutation({
    mutation: {
      onSuccess: (response) => {
        if (response.status === 202) {
          onStarted(response.data.jobId);
          void queryClient.invalidateQueries({ queryKey: getListPairsBacktestsQueryKey() });
        }
      },
    },
  });
  return {
    start: (request: PairsBacktestCreateRequest) => {
      mutation.mutate({ data: request });
    },
    isStarting: mutation.isPending,
    problem: mutation.error === null ? null : toProblem(mutation.error).detail,
  };
}
