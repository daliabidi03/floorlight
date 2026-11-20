import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import {
  followedJobOf,
  isFinished,
  type JobMessage,
  parseJobMessage,
} from "@/features/strategies/utils/job-message";
import {
  getGetRiskLabJobQueryKey,
  useCancelRiskLabJob,
  useGetRiskLabJob,
} from "@/shared/lib/api/generated/risk-lab";
import { subscribeRealtime } from "@/shared/lib/realtime/realtime-client";

/** Sans WebSocket, l'écran relit le job toutes les 2 secondes (ADR-002 D8). */
const POLL_INTERVAL_MS = 2000;

/**
 * Un calcul long de risk-lab (un stress test), suivi en direct (/user/queue/jobs) et
 * relu par l'API jusqu'à sa fin (ADR-002 D8, ADR-037). `onFinished` est appelé une fois, quand
 * le job est fini.
 */
export function useFollowedRiskJob(jobId: string | null, onFinished: () => void) {
  const queryClient = useQueryClient();
  const [live, setLive] = useState<JobMessage | null>(null);
  const query = useGetRiskLabJob(jobId ?? "", {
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
        void queryClient.invalidateQueries({ queryKey: getGetRiskLabJobQueryKey(jobId) });
      }
    });
  }, [jobId, queryClient]);
  const fetched = query.data?.status === 200 ? query.data.data : null;
  const current = live?.jobId === jobId ? live : null;
  const job = followedJobOf(fetched, current);
  // La fin se lit sur le job suivi, message en direct compris : l'écran qui part vers le résultat
  // dès ce message a déjà prévenu `onFinished` (constaté le 20/11/2026 : liste non relue)
  const isDone = job !== null && isFinished(job.status);
  useEffect(() => {
    if (isDone) {
      onFinished();
    }
  }, [isDone, onFinished]);
  const cancel = useCancelRiskLabJob({
    mutation: {
      onSuccess: () =>
        jobId === null
          ? undefined
          : queryClient.invalidateQueries({ queryKey: getGetRiskLabJobQueryKey(jobId) }),
    },
  });
  return {
    job,
    error: query.error,
    cancel: () => {
      if (jobId !== null) {
        cancel.mutate({ jobId });
      }
    },
    isCancelling: cancel.isPending,
  };
}
