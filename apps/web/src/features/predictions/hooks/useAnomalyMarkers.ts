import { useMemo } from "react";

import type { ChartMarker } from "@/features/markets/components/PriceChart";
import type { ChartBar } from "@/features/markets/utils/chart-data";
import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import type { Timeframe } from "@/shared/lib/api/generated/market-engine";

import { anomalyMarkers } from "../utils/market-signals";
import { useMarketSignals } from "./useMarketSignals";

const AI_PERMISSION = "ai:use";
/** Une anomalie concerne une séance : ses repères n'ont de sens que sur les bougies d'un jour. */
const DAILY_TIMEFRAME: Timeframe = "D1";

/** Les séances inhabituelles à repérer sur le graphique (IA-PRD-03), selon l'unité de temps. */
export function useAnomalyMarkers(
  symbol: string,
  timeframe: Timeframe,
  bars: ChartBar[],
): ChartMarker[] {
  const { hasPermission } = useCurrentUser();
  const isDaily = timeframe === DAILY_TIMEFRAME;
  const { signals } = useMarketSignals(symbol, {
    isEnabled: isDaily && hasPermission(AI_PERMISSION),
  });
  return useMemo(
    () => (signals === null || !isDaily ? [] : anomalyMarkers(signals.anomalies, bars)),
    [signals, isDaily, bars],
  );
}
