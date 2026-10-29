import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { previewRisk } from "@/shared/lib/api/generated/core-api";
import { ApiError } from "@/shared/lib/api/http-client";

import { DEMO_PRICE } from "../utils/demo-order";

/** Attente après le dernier mouvement du curseur : un calcul par position atteinte, pas par pixel. */
const SETTLE_DELAY_MS = 150;

/**
 * Feu de risque et VaR du chapitre « Le risque » (F-RSK-13), recalculés par core-api quand le
 * visiteur bouge la quantité ou la volatilité. Chaque réponse est gardée : revenir sur une valeur
 * déjà vue la montre aussitôt ; pendant un calcul, la précédente reste affichée.
 */
export function useRiskPreview(quantity: number, annualVolatility: number, isEnabled: boolean) {
  const [settled, setSettled] = useState({ quantity, annualVolatility });

  useEffect(() => {
    const timer = setTimeout(() => {
      setSettled({ quantity, annualVolatility });
    }, SETTLE_DELAY_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [quantity, annualVolatility]);

  const query = useQuery({
    queryKey: ["public-risk-preview", settled.quantity, settled.annualVolatility],
    queryFn: async () =>
      (
        await previewRisk({
          quantity: settled.quantity,
          price: DEMO_PRICE,
          annualVolatility: settled.annualVolatility,
        })
      ).data,
    enabled: isEnabled,
    staleTime: Infinity,
    placeholderData: keepPreviousData,
  });
  return {
    preview: query.data ?? null,
    isLoading: isEnabled && query.isPending,
    isUpdating: query.isFetching,
    hasError: query.isError,
    correlationId: query.error instanceof ApiError ? query.error.correlationId : null,
    retry: () => {
      void query.refetch();
    },
  };
}
