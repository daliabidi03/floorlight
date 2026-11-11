import { keepPreviousData } from "@tanstack/react-query";

import {
  getGetScenarioRunCandlesQueryKey,
  useGetScenarioRunCandles,
} from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";

/**
 * Les chandeliers des séances jouées (EXT-82), relus à chaque séance : la clé porte la séance,
 * l'ancien graphique reste affiché pendant la lecture suivante.
 */
export function useRunCandles(runId: string, step: number) {
  const query = useGetScenarioRunCandles(runId, {
    query: {
      queryKey: [...getGetScenarioRunCandlesQueryKey(runId), step],
      placeholderData: keepPreviousData,
      enabled: step > 0,
    },
  });
  return {
    candles: query.data?.status === 200 ? query.data.data : null,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}
