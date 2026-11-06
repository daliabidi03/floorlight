import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useState } from "react";

import {
  getGetLatestModelComparisonQueryKey,
  useGetLatestModelComparison,
  useStartModelComparison,
} from "@/shared/lib/api/generated/risk-lab";
import { toProblem } from "@/shared/lib/api/problem";

/** La dernière comparaison des modèles (ST-MDL-07). */
export function useModelComparison() {
  const query = useGetLatestModelComparison();
  return {
    comparison: query.data?.status === 200 ? query.data.data.comparison : null,
    isLoading: query.isPending,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}

/** Relancer la comparaison : un calcul long, suivi par son job. */
export function useStartComparison() {
  const queryClient = useQueryClient();
  const [jobId, setJobId] = useState<string | null>(null);
  const mutation = useStartModelComparison({
    mutation: {
      onSuccess: (response) => {
        if (response.status === 202) {
          setJobId(response.data.jobId);
        }
      },
    },
  });
  const refresh = useCallback(
    () => void queryClient.invalidateQueries({ queryKey: getGetLatestModelComparisonQueryKey() }),
    [queryClient],
  );
  return {
    start: () => {
      mutation.mutate();
    },
    isStarting: mutation.isPending,
    problem: mutation.error === null ? null : toProblem(mutation.error),
    jobId,
    refresh,
  };
}
