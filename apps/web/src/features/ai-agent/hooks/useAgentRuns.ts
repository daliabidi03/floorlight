import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useState } from "react";

import {
  type AgentAlgorithm,
  getGetAgentRunQueryKey,
  getListAgentRunsQueryKey,
  type ReviewVerdict,
  useGetAgentRun,
  useListAgentRuns,
  useReviewAgentDecision,
  useStartAgentRun,
} from "@/shared/lib/api/generated/ai-service";
import { useHasPainted } from "@/shared/lib/use-has-painted";
import { toProblem } from "@/shared/lib/api/problem";

/** Mes entraînements de l'agent (IA-AGT-01), du plus récent au plus ancien. */
export function useAgentRuns(isEnabled = true) {
  const query = useListAgentRuns({ query: { enabled: isEnabled } });
  return {
    runs: query.data?.status === 200 ? query.data.data : null,
    isLoading: isEnabled && query.isPending,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}

/**
 * Un entraînement : comparaison, régimes, explications et journal des décisions. Lu après le
 * premier affichage de la page (EXT-233) : près de 500 Ko qui ne doivent pas le retarder.
 */
export function useAgentRun(runId: string | null) {
  const hasPainted = useHasPainted();
  const query = useGetAgentRun(runId ?? "", {
    query: { enabled: runId !== null && hasPainted },
  });
  return {
    run: query.data?.status === 200 ? query.data.data : null,
    isLoading: runId !== null && query.isPending,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}

/** Lancer un entraînement : un calcul long, suivi par son job. */
export function useStartAgentTraining() {
  const queryClient = useQueryClient();
  const [jobId, setJobId] = useState<string | null>(null);
  const mutation = useStartAgentRun({
    mutation: {
      onSuccess: (response) => {
        if (response.status === 202) {
          setJobId(response.data.jobId);
        }
      },
    },
  });
  const refresh = useCallback(
    () => void queryClient.invalidateQueries({ queryKey: getListAgentRunsQueryKey() }),
    [queryClient],
  );
  return {
    start: (symbol: string, algorithm: AgentAlgorithm) => {
      mutation.mutate({ data: { symbol, algorithm } });
    },
    isStarting: mutation.isPending,
    problem: mutation.error === null ? null : toProblem(mutation.error),
    jobId,
    refresh,
  };
}

/** Dire si l'on est d'accord avec une décision (IA-AGT-04). */
export function useReviewDecision(runId: string) {
  const queryClient = useQueryClient();
  const mutation = useReviewAgentDecision({
    mutation: {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetAgentRunQueryKey(runId) }),
    },
  });
  return (day: string, verdict: ReviewVerdict) => {
    mutation.mutate({ runId, day, data: { verdict } });
  };
}
