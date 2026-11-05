import {
  useGetInstrumentSentiment,
  useGetMarketSentiment,
  useGetSentimentThemes,
} from "@/shared/lib/api/generated/ai-service";
import { toProblem } from "@/shared/lib/api/problem";

const SENTIMENT_STALE_MS = 10 * 60_000;

/** Le sentiment des actualités d'un instrument, jour par jour (IA-SNT-01). */
export function useInstrumentSentiment(symbol: string) {
  const query = useGetInstrumentSentiment(symbol, { query: { staleTime: SENTIMENT_STALE_MS } });
  return {
    sentiment: query.data?.status === 200 ? query.data.data : null,
    isLoading: query.isPending,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}

/** Le sentiment de tous les titres analysés, jour par jour (IA-SNT-02). */
export function useMarketSentiment() {
  const query = useGetMarketSentiment({ query: { staleTime: SENTIMENT_STALE_MS } });
  return {
    sentiment: query.data?.status === 200 ? query.data.data : null,
    isLoading: query.isPending,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}

/** Les thèmes en hausse dans les titres de la semaine (IA-SNT-02). */
export function useSentimentThemes() {
  const query = useGetSentimentThemes({ query: { staleTime: SENTIMENT_STALE_MS } });
  return {
    themes: query.data?.status === 200 ? query.data.data : null,
    isLoading: query.isPending,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}
