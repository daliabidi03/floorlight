import { useListStrategyTemplates } from "@/shared/lib/api/generated/market-engine";

/** La bibliothèque de stratégies (ANA-04) : lue une fois, elle ne change qu'avec le serveur. */
export function useStrategyTemplates() {
  const query = useListStrategyTemplates({ query: { staleTime: Infinity } });
  return {
    templates: query.data?.status === 200 ? query.data.data : null,
    isLoading: query.isPending,
    error: query.error,
    retry: () => void query.refetch(),
  };
}
