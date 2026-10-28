import type { MarketStatusResponse } from "@/shared/lib/api/generated/market-engine";

/**
 * Instant du passé rejoué, à l'instant réel `now` (mode Rejeu historique) : celui publié au
 * dernier battement de cœur, prolongé à la vitesse du rejeu. Null hors du mode Rejeu, ou si le
 * fil des prix est arrêté (l'horloge ne tourne plus).
 */
export function replayMoment(status: MarketStatusResponse, now: Date): Date | null {
  const replay = status.replay;
  if (replay === null || replay === undefined || status.heartbeatAt === null) {
    return null;
  }
  const simulatedAt = Date.parse(replay.simulatedAt);
  if (replay.isFinished || !status.isFeedRunning) {
    return new Date(simulatedAt);
  }
  const elapsedMs = Math.max(0, now.getTime() - Date.parse(status.heartbeatAt));
  return new Date(simulatedAt + elapsedMs * replay.speed);
}

/** « ×1000 » : la vitesse du rejeu, lue « fois mille ». */
export function formatReplaySpeed(speed: number): string {
  return `×${String(speed)}`;
}
