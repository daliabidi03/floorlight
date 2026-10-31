import type { JobStatus } from "@/shared/lib/api/generated/market-engine";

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
