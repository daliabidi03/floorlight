import { useGetPlatformPulse } from "@/shared/lib/api/generated/market-engine";
import { ApiError } from "@/shared/lib/api/http-client";

/** Les mesures de Prometheus changent toutes les 15 s ; le serveur les garde 5 s. */
const REFRESH_MS = 5_000;

/**
 * Pouls de la plateforme du chapitre « Sous le capot » (ADR-015 D5) : cotations par seconde,
 * délais au 95e centile et services en ligne, mesurés par Prometheus. Relu toutes les 5 secondes,
 * seulement pendant que le chapitre est à l'écran.
 */
export function usePlatformPulse(isEnabled: boolean, isVisible: boolean) {
  const query = useGetPlatformPulse({
    query: { enabled: isEnabled, refetchInterval: isVisible ? REFRESH_MS : false },
  });
  return {
    pulse: query.data?.data ?? null,
    isLoading: isEnabled && query.isPending,
    hasError: query.isError,
    correlationId: query.error instanceof ApiError ? query.error.correlationId : null,
    retry: () => {
      void query.refetch();
    },
  };
}
