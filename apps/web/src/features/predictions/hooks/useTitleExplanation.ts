import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useState } from "react";

import {
  getGetTitleExplanationQueryKey,
  useGetTitleExplanation,
  useStartTitleExplanation,
} from "@/shared/lib/api/generated/ai-service";
import { toProblem } from "@/shared/lib/api/problem";

/** L'explication d'un titre, déjà gardée ou pas encore calculée (XAI-00). */
export function useTitleExplanation(articleId: number, isEnabled: boolean) {
  const query = useGetTitleExplanation(articleId, { query: { enabled: isEnabled } });
  const stored = query.data?.status === 200 ? query.data.data : null;
  return {
    explanation: stored?.explanation ?? null,
    isMissing: stored !== null && stored.explanation === null,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}

/** Lancer le calcul : FinBERT relit le titre mot par mot, le worker s'en charge. */
export function useStartTitleExplanationJob(articleId: number) {
  const queryClient = useQueryClient();
  const [jobId, setJobId] = useState<string | null>(null);
  const mutation = useStartTitleExplanation({
    mutation: {
      onSuccess: (response) => {
        if (response.status === 202) {
          setJobId(response.data.jobId);
        }
      },
    },
  });
  const refresh = useCallback(
    () =>
      void queryClient.invalidateQueries({
        queryKey: getGetTitleExplanationQueryKey(articleId),
      }),
    [articleId, queryClient],
  );
  return {
    start: () => {
      mutation.mutate({ articleId });
    },
    isStarting: mutation.isPending,
    problem: mutation.error === null ? null : toProblem(mutation.error),
    jobId,
    refresh,
  };
}
