import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import {
  followedJobOf,
  isFinished,
  type JobMessage,
  parseJobMessage,
} from "@/features/strategies/utils/job-message";
import {
  getGetAiJobQueryKey,
  useCancelAiJob,
  useGetAiJob,
} from "@/shared/lib/api/generated/ai-service";
import { subscribeRealtime } from "@/shared/lib/realtime/realtime-client";

/** Sans WebSocket, l'écran relit le job toutes les 2 secondes (ADR-002 D8). */
const POLL_INTERVAL_MS = 2000;

/**
 * Un calcul long d'ai-service (entraînement d'un modèle), suivi en direct (/user/queue/jobs) et
 * relu par l'API jusqu'à sa fin (ADR-002 D8, ADR-028 D2). `onFinished` est appelé une fois, quand
 * le job est fini.
 */
export function useFollowedAiJob(jobId: string | null, onFinished: () => void) {
  const queryClient = useQueryClient();
  const [live, setLive] = useState<JobMessage | null>(null);
  const query = useGetAiJob(jobId ?? "", {
    query: {
      enabled: jobId !== null,
      refetchInterval: (current) => {
        const data = current.state.data;
        return data?.status === 200 && isFinished(data.data.status) ? false : POLL_INTERVAL_MS;
      },
    },
  });
  useEffect(() => {
    if (jobId === null) {
      return undefined;
    }
    return subscribeRealtime("/user/queue/jobs", (body) => {
      const message = parseJobMessage(body);
      if (message?.jobId !== jobId) {
        return;
      }
      setLive(message);
      if (isFinished(message.status)) {
        void queryClient.invalidateQueries({ queryKey: getGetAiJobQueryKey(jobId) });
      }
    });
  }, [jobId, queryClient]);
  const fetched = query.data?.status === 200 ? query.data.data : null;
  const isDone = fetched !== null && isFinished(fetched.status);
  useEffect(() => {
    if (isDone) {
      onFinished();
    }
  }, [isDone, onFinished]);
  const cancel = useCancelAiJob({
    mutation: {
      onSuccess: () =>
        jobId === null
          ? undefined
          : queryClient.invalidateQueries({ queryKey: getGetAiJobQueryKey(jobId) }),
    },
  });
  const current = live?.jobId === jobId ? live : null;
  return {
    job: followedJobOf(fetched, current),
    error: query.error,
    cancel: () => {
      if (jobId !== null) {
        cancel.mutate({ jobId });
      }
    },
    isCancelling: cancel.isPending,
  };
}
