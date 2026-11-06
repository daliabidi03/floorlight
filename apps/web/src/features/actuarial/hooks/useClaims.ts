import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useState } from "react";

import {
  type ClaimModelRequest,
  type ContractRequest,
  getListClaimModelsQueryKey,
  useComputeClaimProbability,
  useListClaimModels,
  useStartClaimTraining,
} from "@/shared/lib/api/generated/risk-lab";
import { toProblem } from "@/shared/lib/api/problem";

/** Mes modèles de sinistralité, du plus récent au plus ancien (ACT-03). */
export function useClaimModels() {
  const query = useListClaimModels();
  return {
    models: query.data?.status === 200 ? query.data.data : null,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}

/** Entraîner un modèle : un calcul long, suivi par son job. */
export function useStartClaimModel() {
  const queryClient = useQueryClient();
  const [jobId, setJobId] = useState<string | null>(null);
  const mutation = useStartClaimTraining({
    mutation: {
      onSuccess: (response) => {
        if (response.status === 202) {
          setJobId(response.data.jobId);
        }
      },
    },
  });
  const refresh = useCallback(
    () => void queryClient.invalidateQueries({ queryKey: getListClaimModelsQueryKey() }),
    [queryClient],
  );
  return {
    start: (data: ClaimModelRequest) => {
      mutation.mutate({ data });
    },
    isStarting: mutation.isPending,
    problem: mutation.error === null ? null : toProblem(mutation.error),
    jobId,
    refresh,
  };
}

/** La probabilité de sinistre d'un contrat, avec son explication. */
export function useClaimProbability() {
  const mutation = useComputeClaimProbability();
  return {
    compute: (modelId: string, contract: ContractRequest) => {
      mutation.mutate({ modelId, data: { contract } });
    },
    result: mutation.data?.status === 200 ? mutation.data.data : null,
    isComputing: mutation.isPending,
    problem: mutation.error === null ? null : toProblem(mutation.error),
  };
}
