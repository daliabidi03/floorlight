import { useGetIndicators } from "@/shared/lib/api/generated/market-engine";

import { TECHNICAL_SPECS, technicalReadings } from "../utils/technical-readings";

const CANDLES_READ = 200;

/** Les dernières valeurs des indicateurs d'un instrument, sur ses bougies journalières. */
export function useTechnicalReadings(symbol: string) {
  const query = useGetIndicators(symbol, {
    timeframe: "D1",
    limit: CANDLES_READ,
    specs: TECHNICAL_SPECS,
  });
  return {
    readings: query.data?.status === 200 ? technicalReadings(query.data.data) : null,
    error: query.error,
    retry: () => void query.refetch(),
  };
}
