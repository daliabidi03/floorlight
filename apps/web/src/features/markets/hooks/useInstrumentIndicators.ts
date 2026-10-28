import { useMemo } from "react";

import { type Timeframe, useGetIndicators } from "@/shared/lib/api/generated/market-engine";

import { type ChartIndicator, toChartIndicators } from "../utils/indicator-data";
import { isIntraday, timeframeChoice } from "../utils/timeframes";

// Indicateurs relus avec les bougies : souvent en 1 min à 1 h (la bougie en cours bouge), chaque
// minute à partir de 1 j. Ils sont calculés par le serveur (ANA-01), jamais dans le navigateur.
const INTRADAY_REFRESH_MS = 10_000;
const DAILY_REFRESH_MS = 60_000;
const NO_INDICATORS: ChartIndicator[] = [];

/** Indicateurs choisis pour le graphique d'un instrument, sur les mêmes bougies que le prix. */
export function useInstrumentIndicators(symbol: string, timeframe: Timeframe, specs: string[]) {
  const query = useGetIndicators(
    symbol,
    { timeframe, limit: timeframeChoice(timeframe).limit, specs },
    {
      query: {
        enabled: specs.length > 0,
        refetchInterval: isIntraday(timeframe) ? INTRADAY_REFRESH_MS : DAILY_REFRESH_MS,
        // Pendant le rechargement d'un autre choix, les courbes précédentes restent affichées
        placeholderData: (previous) => previous,
      },
    },
  );
  const response = specs.length > 0 && query.data?.status === 200 ? query.data.data : null;
  const indicators = useMemo(
    () => (response === null ? NO_INDICATORS : toChartIndicators(response)),
    [response],
  );
  return { indicators, error: specs.length > 0 ? query.error : null };
}
