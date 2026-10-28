import { useGetNews } from "@/shared/lib/api/generated/market-engine";

/** Les flux sont lus toutes les 15 minutes : relire toutes les 5 minutes suffit. */
const NEWS_REFRESH_MS = 300_000;
const NEWS_COUNT = 12;

/** Actualités financières (UI-06, OBJ-03) : les plus récentes, ou celles d'un instrument. */
export function useNews(symbol?: string) {
  const result = useGetNews(
    { ...(symbol === undefined ? {} : { symbol }), limit: NEWS_COUNT },
    { query: { refetchInterval: NEWS_REFRESH_MS } },
  );
  const response = result.data?.status === 200 ? result.data.data : null;
  return {
    articles: response?.articles ?? [],
    sources: response?.sources ?? [],
    lastCollectedAt: response?.lastCollectedAt ?? null,
    isLoading: result.isPending,
    error: result.error,
    retry: () => void result.refetch(),
  };
}
