import { useGetAssetScore } from "@/shared/lib/api/generated/ai-service";
import { toProblem } from "@/shared/lib/api/problem";

/** Une note se recalcule au plus toutes les 10 minutes côté service. */
const SCORE_STALE_MS = 10 * 60_000;

/** Les notes de risque et de performance attendue d'un instrument (IA-PRD-04). */
export function useAssetScore(symbol: string) {
  const query = useGetAssetScore(symbol, { query: { staleTime: SCORE_STALE_MS } });
  const forecast = query.data?.status === 200 ? query.data.data : null;
  return {
    score: forecast?.score ?? null,
    isLoading: query.isPending,
    hasNoScore: forecast !== null && forecast.score === null,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}
