import { useGetPairsBacktest } from "@/shared/lib/api/generated/market-engine";

/** Un de mes backtests de paires : modèle, écart réduit, courbes et exécutions. */
export function usePairsBacktest(backtestId: string | null) {
  const query = useGetPairsBacktest(backtestId ?? "", {
    query: { enabled: backtestId !== null, staleTime: Infinity },
  });
  return {
    backtest: query.data?.status === 200 ? query.data.data : null,
    isLoading: backtestId !== null && query.isPending,
    error: query.error,
    retry: () => void query.refetch(),
  };
}
