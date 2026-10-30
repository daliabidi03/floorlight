import { keepPreviousData } from "@tanstack/react-query";

import { useGetPlatformSupervision } from "@/shared/lib/api/generated/core-api";

/** Mesures, sources et base relues toutes les 10 secondes tant que l'écran est ouvert (ADM-12). */
export const SUPERVISION_REFRESH_INTERVAL_MS = 10_000;

export function usePlatformSupervision() {
  const result = useGetPlatformSupervision({
    query: { placeholderData: keepPreviousData, refetchInterval: SUPERVISION_REFRESH_INTERVAL_MS },
  });
  return {
    supervision: result.data?.status === 200 ? result.data.data : null,
    isLoading: result.isPending,
    error: result.error,
    retry: () => void result.refetch(),
  };
}
