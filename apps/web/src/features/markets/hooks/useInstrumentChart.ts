import { useEffect, useMemo, useState } from "react";

import {
  type DataSourceResponse,
  type Timeframe,
  useGetCandles,
} from "@/shared/lib/api/generated/market-engine";

import { useQuoteStore } from "../api/quote-store";
import { type ChartBar, toChartBars, withQuote } from "../utils/chart-data";
import { isIntraday, timeframeChoice } from "../utils/timeframes";
import { useQuoteSubscriptions } from "./useLiveQuotes";

/** Les bougies journalières et plus longues sont relues chaque minute (la journée avance). */
const DAILY_REFRESH_MS = 60_000;

/** Bougies prolongées en direct, rattachées à l'historique qu'elles prolongent. */
interface LiveBars {
  base: ChartBar[];
  bars: ChartBar[];
}

/**
 * Bougies d'un instrument pour le graphique (UI-07) : historique du moteur de marché, puis, en
 * 1 min, 5 min et 1 h, la bougie en cours mise à jour à chaque cotation reçue par WebSocket.
 */
export function useInstrumentChart(symbol: string, timeframe: Timeframe) {
  useQuoteSubscriptions([symbol]);
  const query = useGetCandles(
    symbol,
    { timeframe, limit: timeframeChoice(timeframe).limit },
    { query: { refetchInterval: isIntraday(timeframe) ? false : DAILY_REFRESH_MS } },
  );
  const response = query.data?.status === 200 ? query.data.data : null;
  const history = useMemo(
    () => (response === null ? [] : toChartBars(response.candles)),
    [response],
  );
  const [live, setLive] = useState<LiveBars | null>(null);

  useEffect(() => {
    if (!isIntraday(timeframe)) {
      return undefined;
    }
    return useQuoteStore.subscribe((state, previous) => {
      const quote = state.quotes[symbol]?.quote;
      const previousQuote = previous.quotes[symbol]?.quote;
      if (quote === undefined || quote === previousQuote) {
        return;
      }
      // Volume cumulé de la séance : ce tick apporte la différence (0 si une séance commence).
      const added =
        previousQuote !== undefined && quote.volume >= previousQuote.volume
          ? quote.volume - previousQuote.volume
          : 0;
      setLive((current) => {
        const start = current !== null && current.base === history ? current.bars : history;
        return { base: history, bars: withQuote(start, quote, timeframe, added) };
      });
    });
  }, [symbol, timeframe, history]);

  const bars = live !== null && live.base === history ? live.bars : history;
  const sources: DataSourceResponse[] = response?.sources ?? [];
  return {
    bars,
    sources,
    isLoading: query.isPending,
    error: query.error,
    retry: () => void query.refetch(),
  };
}
