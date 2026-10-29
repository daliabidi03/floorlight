import { useListOfficialSources } from "@/shared/lib/api/generated/market-engine";

/** La liste change avec une migration ou une correction de l'administrateur : relue chaque heure. */
const STALE_TIME_MS = 60 * 60 * 1000;

/** Institutions publiques citées au pied de la page d'accueil (ADR-015 D6). */
export function useOfficialSources(isEnabled: boolean) {
  const query = useListOfficialSources({ query: { enabled: isEnabled, staleTime: STALE_TIME_MS } });
  return {
    sources: query.data?.data ?? [],
    isLoading: isEnabled && query.isPending,
    hasError: query.isError,
    retry: () => {
      void query.refetch();
    },
  };
}
