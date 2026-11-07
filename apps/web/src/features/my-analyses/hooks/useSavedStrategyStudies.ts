import { useListStrategyStudies } from "@/shared/lib/api/generated/market-engine";

/** Mes tests de robustesse enregistrés, du plus récent au plus ancien. */
export function useSavedStrategyStudies(isAllowed: boolean) {
  const query = useListStrategyStudies({ query: { enabled: isAllowed } });
  return {
    studies: query.data?.status === 200 ? query.data.data : null,
    error: query.error,
    retry: () => void query.refetch(),
  };
}
