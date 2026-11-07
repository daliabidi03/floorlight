import { useQueryClient } from "@tanstack/react-query";

import {
  getGetLiveStrategyQueryKey,
  getListLiveStrategiesQueryKey,
  type StartLiveStrategyRequest,
  useGetLiveStrategy,
  useListLiveStrategies,
  useStartLiveStrategy as useStartLiveStrategyMutation,
  useStopLiveStrategy as useStopLiveStrategyMutation,
} from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";

/** Une décision par minute au plus : l'écran relit ses stratégies au même rythme. */
const REFRESH_MS = 60_000;

/** Mes stratégies en direct (EXT-16). */
export function useLiveStrategies() {
  const query = useListLiveStrategies({ query: { refetchInterval: REFRESH_MS } });
  return {
    strategies: query.data?.status === 200 ? query.data.data : null,
    error: query.error,
    retry: () => void query.refetch(),
  };
}

/** Une stratégie : ses décisions expliquées et son écart au backtest. */
export function useLiveStrategy(strategyId: string) {
  const query = useGetLiveStrategy(strategyId, { query: { refetchInterval: REFRESH_MS } });
  return {
    detail: query.data?.status === 200 ? query.data.data : null,
    error: query.error,
    retry: () => void query.refetch(),
  };
}

export function useStartLiveStrategy(onStarted: () => void) {
  const queryClient = useQueryClient();
  const mutation = useStartLiveStrategyMutation({
    mutation: {
      onSuccess: () => {
        onStarted();
        void queryClient.invalidateQueries({ queryKey: getListLiveStrategiesQueryKey() });
      },
    },
  });
  return {
    start: (request: StartLiveStrategyRequest) => {
      mutation.mutate({ data: request });
    },
    isStarting: mutation.isPending,
    problem: mutation.error === null ? null : toProblem(mutation.error).detail,
  };
}

export function useStopLiveStrategy(strategyId: string) {
  const queryClient = useQueryClient();
  const mutation = useStopLiveStrategyMutation({
    mutation: {
      onSuccess: () => {
        void queryClient.invalidateQueries({ queryKey: getListLiveStrategiesQueryKey() });
        void queryClient.invalidateQueries({ queryKey: getGetLiveStrategyQueryKey(strategyId) });
      },
    },
  });
  return {
    stop: () => {
      mutation.mutate({ strategyId });
    },
    isStopping: mutation.isPending,
    problem: mutation.error === null ? null : toProblem(mutation.error).detail,
  };
}
