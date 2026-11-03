import { useListPairsBacktests } from "@/shared/lib/api/generated/market-engine";

/** Mes backtests de paires (« Mes analyses »), seulement pour qui peut en lancer. */
export function usePairsBacktests(isEnabled: boolean) {
  const query = useListPairsBacktests({ query: { enabled: isEnabled } });
  return {
    backtests: query.data?.status === 200 ? query.data.data : null,
    isLoading: isEnabled && query.isPending,
    error: query.error,
    retry: () => void query.refetch(),
  };
}
