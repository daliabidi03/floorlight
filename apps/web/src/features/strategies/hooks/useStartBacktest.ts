import { useQueryClient } from "@tanstack/react-query";

import {
  getListBacktestsQueryKey,
  useStartBacktest as useStartBacktestMutation,
} from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";

import { type BacktestValues, toBacktestRequest } from "../utils/backtest-form";

/**
 * Lancer un backtest : le serveur vérifie la demande puis répond tout de suite avec le job
 * (202) ; `onStarted` reçoit son identifiant. Un refus (période, paramètres…) est expliqué.
 */
export function useStartBacktest(onStarted: (jobId: string) => void) {
  const queryClient = useQueryClient();
  const mutation = useStartBacktestMutation({
    mutation: {
      onSuccess: (response) => {
        if (response.status === 202) {
          onStarted(response.data.jobId);
          void queryClient.invalidateQueries({ queryKey: getListBacktestsQueryKey() });
        }
      },
    },
  });
  return {
    start: (values: BacktestValues) => {
      mutation.mutate({ data: toBacktestRequest(values) });
    },
    isStarting: mutation.isPending,
    problem: mutation.error === null ? null : toProblem(mutation.error).detail,
  };
}
