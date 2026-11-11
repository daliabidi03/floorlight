import { useGetOrderBook } from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";

/** Le carnet suit le dernier prix : relu toutes les cinq secondes tant que l'écran est ouvert. */
const BOOK_REFRESH_MS = 5_000;

/** Le carnet d'ordres simulé d'un instrument (EXT-75). */
export function useOrderBook(symbol: string) {
  const isEnabled = symbol !== "";
  const query = useGetOrderBook(symbol, {
    query: { enabled: isEnabled, refetchInterval: BOOK_REFRESH_MS, staleTime: BOOK_REFRESH_MS },
  });
  return {
    book: query.data?.status === 200 ? query.data.data : null,
    isLoading: isEnabled && query.isPending,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}
