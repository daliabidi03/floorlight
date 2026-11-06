import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useState } from "react";

import {
  getListPricingModelsQueryKey,
  type PricingModelRequest,
  type QuoteRequest,
  useListPricingModels,
  useListPricingVariables,
  useQuotePremium,
  useStartPricingTraining,
} from "@/shared/lib/api/generated/risk-lab";
import { toProblem } from "@/shared/lib/api/problem";

/** Les variables d'un tarif : leurs noms, leurs bornes, leurs valeurs (ACT-01). */
export function usePricingVariables() {
  const query = useListPricingVariables();
  return {
    variables: query.data?.status === 200 ? query.data.data : null,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}

/** Mes modèles de tarification, du plus récent au plus ancien. */
export function usePricingModels() {
  const query = useListPricingModels();
  return {
    models: query.data?.status === 200 ? query.data.data : null,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}

/** Entraîner un modèle : un calcul long, suivi par son job. */
export function useStartPricing() {
  const queryClient = useQueryClient();
  const [jobId, setJobId] = useState<string | null>(null);
  const mutation = useStartPricingTraining({
    mutation: {
      onSuccess: (response) => {
        if (response.status === 202) {
          setJobId(response.data.jobId);
        }
      },
    },
  });
  const refresh = useCallback(
    () => void queryClient.invalidateQueries({ queryKey: getListPricingModelsQueryKey() }),
    [queryClient],
  );
  return {
    start: (data: PricingModelRequest) => {
      mutation.mutate({ data });
    },
    isStarting: mutation.isPending,
    problem: mutation.error === null ? null : toProblem(mutation.error),
    jobId,
    refresh,
  };
}

/** La prime d'un contrat, avec son explication. */
export function useQuote() {
  const mutation = useQuotePremium();
  return {
    compute: (modelId: string, data: QuoteRequest) => {
      mutation.mutate({ modelId, data });
    },
    quote: mutation.data?.status === 200 ? mutation.data.data : null,
    isComputing: mutation.isPending,
    problem: mutation.error === null ? null : toProblem(mutation.error),
  };
}
