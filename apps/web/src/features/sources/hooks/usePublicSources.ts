import { useListPublicSources } from "@/shared/lib/api/generated/market-engine";

/** La liste change avec une migration ou une correction de l'administrateur : relue chaque heure. */
const STALE_TIME_MS = 60 * 60 * 1000;

/** Toutes les sources de Floorlight, telles que la page « Sources et méthodologie » les cite. */
export function usePublicSources(isEnabled = true) {
  const query = useListPublicSources({ query: { enabled: isEnabled, staleTime: STALE_TIME_MS } });
  return {
    sources: query.data?.status === 200 ? query.data.data : null,
    hasError: query.isError,
    retry: () => {
      void query.refetch();
    },
  };
}
