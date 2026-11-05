import { useGetMarketSignals } from "@/shared/lib/api/generated/ai-service";
import { toProblem } from "@/shared/lib/api/problem";

/** Les signaux se recalculent au plus toutes les 10 minutes côté service. */
const SIGNALS_STALE_MS = 10 * 60_000;

/** Le régime de marché d'un instrument et ses séances inhabituelles (IA-PRD-03). */
export function useMarketSignals(symbol: string, { isEnabled = true } = {}) {
  const query = useGetMarketSignals(symbol, {
    query: { staleTime: SIGNALS_STALE_MS, enabled: isEnabled },
  });
  return {
    signals: query.data?.status === 200 ? query.data.data : null,
    isLoading: isEnabled && query.isPending,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}
