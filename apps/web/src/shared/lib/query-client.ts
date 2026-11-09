import { QueryClient } from "@tanstack/react-query";

import { retryDelay, shouldRetry } from "@/shared/lib/api/retry-policy";

/** Une donnée lue reste fraîche 30 secondes : changer d'écran ne relance pas chaque lecture. */
export const STALE_TIME_MS = 30_000;

/**
 * Le cache des requêtes de l'application (TanStack Query). Les tests qui doivent se comporter
 * comme l'application (fraîcheur des données comprise) créent le même.
 */
export function createAppQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: STALE_TIME_MS,
        retry: shouldRetry,
        retryDelay,
        refetchOnWindowFocus: false,
      },
    },
  });
}
