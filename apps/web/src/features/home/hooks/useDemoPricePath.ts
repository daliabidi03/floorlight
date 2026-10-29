import { keepPreviousData } from "@tanstack/react-query";

import { useGetDemoPricePath } from "@/shared/lib/api/generated/market-engine";
import { ApiError } from "@/shared/lib/api/http-client";

import { DEMO_STEPS } from "../utils/demo-order";

/**
 * Trajectoire GBM du chapitre « Le prix » (ADR-015 D3), calculée par le moteur avec la dérive et
 * la volatilité de son modèle de Coca-Cola. Une même graine donne la même trajectoire : elle est
 * gardée tant que la page reste ouverte. Lue seulement à l'approche du chapitre.
 */
export function useDemoPricePath(seed: number, isEnabled: boolean) {
  const query = useGetDemoPricePath(
    { steps: DEMO_STEPS, seed },
    { query: { enabled: isEnabled, staleTime: Infinity, placeholderData: keepPreviousData } },
  );
  return {
    path: query.data?.data ?? null,
    isLoading: isEnabled && query.isPending,
    hasError: query.isError,
    correlationId: query.error instanceof ApiError ? query.error.correlationId : null,
    retry: () => {
      void query.refetch();
    },
  };
}
