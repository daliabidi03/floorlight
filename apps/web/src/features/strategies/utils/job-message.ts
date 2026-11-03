import type { JobResponse, JobStatus } from "@/shared/lib/api/generated/market-engine";

/**
 * Message de core-api sur /user/queue/jobs (ADR-002 D8) : où en est un calcul long. Il ne porte ni
 * paramètres ni résultats : l'écran relit le job et son résultat par l'API.
 */
export interface JobMessage {
  service: string;
  jobId: string;
  kind: string;
  status: JobStatus;
  progress: number;
  message: string;
  resultId: string | null;
}

const FINISHED: readonly JobStatus[] = ["SUCCEEDED", "FAILED", "CANCELLED"];

export function isFinished(status: JobStatus): boolean {
  return FINISHED.includes(status);
}

/** Message WebSocket → avancement d'un job ; un message incomplet est ignoré. */
export function parseJobMessage(body: string): JobMessage | null {
  try {
    const message: unknown = JSON.parse(body);
    if (
      typeof message === "object" &&
      message !== null &&
      "jobId" in message &&
      typeof message.jobId === "string" &&
      "progress" in message &&
      typeof message.progress === "number" &&
      "status" in message &&
      typeof message.status === "string"
    ) {
      return message as JobMessage;
    }
    return null;
  } catch {
    return null;
  }
}

export interface FollowedJob {
  status: JobStatus;
  progress: number;
  message: string;
  error: string | null;
  resultId: string | null;
}

/**
 * Le plus avancé des deux : le message en direct pendant le calcul, l'API une fois fini. Les jobs
 * de market-engine et d'ai-service ont la même forme (ADR-002 D8).
 */
export function followedJobOf(
  fetched: JobResponse | null,
  live: JobMessage | null,
): FollowedJob | null {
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
