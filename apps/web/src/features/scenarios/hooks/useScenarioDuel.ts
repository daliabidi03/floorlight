import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useState } from "react";

import { useFollowedAiJob } from "@/features/admin/hooks/useFollowedAiJob";
import {
  getGetScenarioDuelQueryKey,
  useGetScenarioDuel,
  useStartScenarioDuel,
} from "@/shared/lib/api/generated/ai-service";
import { toProblem } from "@/shared/lib/api/problem";

/**
 * Le duel contre l'agent sur une crise réelle (EXT-02) : lancé après la partie, suivi par son job,
 * puis relu. Tant qu'il n'est pas joué, l'API répond sans duel et l'écran propose de le lancer.
 */
export function useScenarioDuel(runId: string) {
  const queryClient = useQueryClient();
  const [jobId, setJobId] = useState<string | null>(null);
  const result = useGetScenarioDuel(runId);
  const refresh = useCallback(
    () => void queryClient.invalidateQueries({ queryKey: getGetScenarioDuelQueryKey(runId) }),
    [runId, queryClient],
  );
  const followed = useFollowedAiJob(jobId, refresh);
  const start = useStartScenarioDuel({
    mutation: {
      onSuccess: (response) => {
        if (response.status === 202) {
          setJobId(response.data.jobId);
        }
      },
    },
  });
  return {
    duel: result.data?.status === 200 ? result.data.data : null,
    isLoading: result.isPending,
    job: jobId === null ? null : followed.job,
    cancel: followed.cancel,
    isCancelling: followed.isCancelling,
    run: () => {
      start.mutate({ data: { runId } });
    },
    isStarting: start.isPending,
    problem: start.error === null ? null : toProblem(start.error).detail,
  };
}
