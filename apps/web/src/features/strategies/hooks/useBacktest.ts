import { useGetBacktest } from "@/shared/lib/api/generated/market-engine";

/** Un de mes backtests : mesures, courbes et exécutions de chaque stratégie. */
export function useBacktest(backtestId: string | null) {
  const query = useGetBacktest(backtestId ?? "", {
    query: { enabled: backtestId !== null, staleTime: Infinity },
  });
  return {
    backtest: query.data?.status === 200 ? query.data.data : null,
    isLoading: backtestId !== null && query.isPending,
    error: query.error,
    retry: () => void query.refetch(),
  };
}
