import { useListOptionStrategies } from "@/shared/lib/api/generated/market-engine";

/** Les stratégies d'options du laboratoire (FOR-04) : lues une fois, fixées par le serveur. */
export function useOptionStrategies() {
  const query = useListOptionStrategies({ query: { staleTime: Infinity } });
  return {
    strategies: query.data?.status === 200 ? query.data.data : null,
    error: query.error,
    retry: () => void query.refetch(),
  };
}
