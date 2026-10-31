import { useListBacktests } from "@/shared/lib/api/generated/market-engine";

/** Mes backtests enregistrés, du plus récent au plus ancien (sans courbes). */
export function useSavedBacktests(isAllowed: boolean) {
  const query = useListBacktests({ query: { enabled: isAllowed } });
  return {
    backtests: query.data?.status === 200 ? query.data.data : null,
    error: query.error,
    retry: () => void query.refetch(),
  };
}
