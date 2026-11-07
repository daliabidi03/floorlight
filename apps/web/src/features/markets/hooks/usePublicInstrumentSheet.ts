import {
  useGetPublicCandles,
  useGetPublicInstrument,
  useGetPublicNews,
} from "@/shared/lib/api/generated/market-engine";

import { toChartBars } from "../utils/chart-data";

/** Les cours affichables suivent le direct : la fiche est relue toutes les 15 secondes. */
const REFRESH_MS = 15_000;
/** Un an de séances : la tendance se lit d'un coup d'œil. */
const DAILY_CANDLES = 260;
const HEADLINES = 6;

/**
 * La fiche d'un instrument vue par un visiteur (ADR-029 D2, EXT-23) : sa fiche, puis ce que demande
 * l'onglet ouvert : ses bougies s'il est affichable (jamais pour un cours réservé), ses titres.
 */
export function usePublicInstrumentSheet(
  symbol: string,
  sections: { hasChart: boolean; hasNews: boolean },
) {
  const sheet = useGetPublicInstrument(symbol, { query: { refetchInterval: REFRESH_MS } });
  const instrument = sheet.data?.status === 200 ? sheet.data.data : null;
  const isDisplayable = instrument !== null && !instrument.isQuoteReserved;
  const candles = useGetPublicCandles(
    symbol,
    { timeframe: "D1", limit: DAILY_CANDLES },
    { query: { enabled: isDisplayable && sections.hasChart } },
  );
  const news = useGetPublicNews(
    { symbol, limit: HEADLINES },
    { query: { enabled: instrument !== null && sections.hasNews } },
  );
  const chart = candles.data?.status === 200 ? candles.data.data : null;
  return {
    instrument,
    isLoading: sheet.isPending,
    error: sheet.error,
    retry: () => void sheet.refetch(),
    bars: chart === null ? null : toChartBars(chart.candles),
    chartSources: chart?.sources ?? [],
    chartError: candles.error,
    headlines: news.data?.status === 200 ? news.data.data : null,
  };
}
