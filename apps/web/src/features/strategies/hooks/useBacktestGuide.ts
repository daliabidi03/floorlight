import { useGetBacktestGuide } from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";

/** Le guide ne change qu'avec le code du moteur : une lecture par session suffit. */
const GUIDE_STALE_MS = Number.POSITIVE_INFINITY;

/** « Comment ce résultat est obtenu » (EXT-77), lu à la première ouverture du volet. */
export function useBacktestGuide({ isEnabled }: { isEnabled: boolean }) {
  const query = useGetBacktestGuide({ query: { enabled: isEnabled, staleTime: GUIDE_STALE_MS } });
  return {
    guide: query.data?.status === 200 ? query.data.data : null,
    isLoading: isEnabled && query.isPending,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}
