import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import {
  getGetMarketJobQueryKey,
  type JobResponse,
  type JobStatus,
  useCancelMarketJob,
  useGetMarketJob,
} from "@/shared/lib/api/generated/market-engine";
import { subscribeRealtime } from "@/shared/lib/realtime/realtime-client";

import { isFinished, type JobMessage, parseJobMessage } from "../utils/job-message";

/** Sans WebSocket, l'écran relit le job toutes les 2 secondes (ADR-002 D8). */
const POLL_INTERVAL_MS = 2000;

export interface FollowedJob {
  status: JobStatus;
  progress: number;
  message: string;
  error: string | null;
  resultId: string | null;
}

/** Le plus avancé des deux : le message en direct pendant le calcul, l'API une fois fini. */
function combine(fetched: JobResponse | null, live: JobMessage | null): FollowedJob | null {
  if (fetched === null) {
    return null;
  }
  if (live === null || isFinished(fetched.status) || live.progress < fetched.progress) {
    return {
      status: fetched.status,
      progress: fetched.progress,
      message: fetched.message,
      error: fetched.error,
      resultId: fetched.resultId,
    };
  }
  return {
    status: live.status,
    progress: live.progress,
    message: live.message,
    error: null,
    resultId: live.resultId,
  };
}

/**
 * Un calcul long de market-engine, suivi en direct (/user/queue/jobs) et relu par l'API jusqu'à
 * sa fin (NFR-01, ADR-002 D8). `cancel` l'arrête : tout de suite s'il attend, à l'étape suivante
 * s'il tourne.
 */
export function useFollowedJob(jobId: string | null) {
  const queryClient = useQueryClient();
  const [live, setLive] = useState<JobMessage | null>(null);
  const query = useGetMarketJob(jobId ?? "", {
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
        void queryClient.invalidateQueries({ queryKey: getGetMarketJobQueryKey(jobId) });
      }
    });
  }, [jobId, queryClient]);
  const cancel = useCancelMarketJob({
    mutation: {
      onSuccess: () =>
        jobId === null
          ? undefined
          : queryClient.invalidateQueries({ queryKey: getGetMarketJobQueryKey(jobId) }),
    },
  });
  const fetched = query.data?.status === 200 ? query.data.data : null;
  const current = live?.jobId === jobId ? live : null;
  return {
    job: combine(fetched, current),
    error: query.error,
    cancel: () => {
      if (jobId !== null) {
        cancel.mutate({ jobId });
      }
    },
    isCancelling: cancel.isPending,
  };
}
