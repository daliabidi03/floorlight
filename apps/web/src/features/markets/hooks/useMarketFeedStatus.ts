import { useEffect, useState } from "react";

import {
  type MarketStatusResponse,
  useGetMarketStatus,
} from "@/shared/lib/api/generated/market-engine";
import { subscribeRealtime } from "@/shared/lib/realtime/realtime-client";

const STATUS_TOPIC = "/topic/market-status";

/** Ce qu'un message de /topic/market-status apporte (le reste vient de GET /api/v1/market/status). */
interface StatusMessage {
  mode: MarketStatusResponse["mode"];
  source: MarketStatusResponse["source"];
  isSessionScheduleEnforced: boolean;
  tickIntervalMs: number;
  heartbeatAt: string;
  /** Horloge du rejeu (mode Rejeu historique), null sinon */
  replay?: MarketStatusResponse["replay"];
  /** État du fournisseur (mode Réel différé), null sinon */
  realDelayed?: MarketStatusResponse["realDelayed"];
}

function parseStatusMessage(body: string): StatusMessage | null {
  try {
    const message: unknown = JSON.parse(body);
    return typeof message === "object" &&
      message !== null &&
      "mode" in message &&
      "heartbeatAt" in message
      ? (message as StatusMessage)
      : null;
  } catch {
    return null;
  }
}

/**
 * Mode du moteur de marché (Simulé, Rejeu, Réel différé) et état du fil des prix, toujours affichés
 * (CLAUDE.md §5). Lu au chargement, puis tenu à jour en direct : un changement de mode par
 * l'administrateur bascule le badge sans recharger la page.
 */
export function useMarketFeedStatus(): {
  status: MarketStatusResponse | null;
  isUnavailable: boolean;
} {
  const result = useGetMarketStatus({ query: { refetchInterval: 30_000 } });
  const [live, setLive] = useState<StatusMessage | null>(null);

  useEffect(
    () =>
      subscribeRealtime(STATUS_TOPIC, (body) => {
        const message = parseStatusMessage(body);
        if (message !== null) {
          setLive(message);
        }
      }),
    [],
  );

  const fetched = result.data?.status === 200 ? result.data.data : null;
  if (fetched === null) {
    return { status: null, isUnavailable: result.isError };
  }
  const isLiveNewer =
    live !== null && (fetched.heartbeatAt === null || live.heartbeatAt > fetched.heartbeatAt);
  return {
    status: isLiveNewer
      ? {
          ...fetched,
          ...live,
          // Absents du message : ils ne valent plus (le mode a changé depuis la lecture)
          replay: live.replay ?? null,
          realDelayed: live.realDelayed ?? null,
          isFeedRunning: true,
        }
      : fetched,
    isUnavailable: false,
  };
}
