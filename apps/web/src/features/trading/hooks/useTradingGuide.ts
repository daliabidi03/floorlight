import { useGetTradingGuide } from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";

/** Les coûts changent rarement (réglage de l'administrateur) : une lecture par minute suffit. */
const GUIDE_STALE_MS = 60_000;

/** « Comment trader ici » (EXT-74), lu à l'ouverture de la fenêtre. */
export function useTradingGuide({ isEnabled }: { isEnabled: boolean }) {
  const query = useGetTradingGuide({ query: { enabled: isEnabled, staleTime: GUIDE_STALE_MS } });
  return {
    guide: query.data?.status === 200 ? query.data.data : null,
    isLoading: isEnabled && query.isPending,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}
