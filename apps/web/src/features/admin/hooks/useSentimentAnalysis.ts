import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useState } from "react";

import {
  getGetSentimentStatusQueryKey,
  useGetSentimentStatus,
  useStartSentimentAnalysis,
} from "@/shared/lib/api/generated/ai-service";
import { toProblem } from "@/shared/lib/api/problem";

/** La dernière analyse du sentiment et ses mesures par langue (ADM-07). */
export function useSentimentStatus() {
  const query = useGetSentimentStatus();
  return {
    status: query.data?.status === 200 ? query.data.data : null,
    error: query.error,
    retry: () => void query.refetch(),
  };
}

/** Lancer l'analyse des nouveaux titres : un calcul long, suivi par son job. */
export function useStartSentiment() {
  const queryClient = useQueryClient();
  const [jobId, setJobId] = useState<string | null>(null);
  const mutation = useStartSentimentAnalysis({
    mutation: {
      onSuccess: (response) => {
        if (response.status === 202) {
          setJobId(response.data.jobId);
        }
      },
    },
  });
  const refresh = useCallback(
    () => void queryClient.invalidateQueries({ queryKey: getGetSentimentStatusQueryKey() }),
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
