import {
  type GetNewsParams,
  useGetNews,
  useGetNewsFilters,
} from "@/shared/lib/api/generated/market-engine";

import { type NewsFilterValues, NO_NEWS_FILTER } from "../utils/news";

/** Les flux sont lus toutes les 15 minutes : relire toutes les 5 minutes suffit. */
const NEWS_REFRESH_MS = 300_000;
const NEWS_COUNT = 12;
const POSITION_NEWS_COUNT = 6;

/** Paramètres de la requête : seuls les filtres choisis sont envoyés. */
function newsParams(filters: NewsFilterValues): GetNewsParams {
  return {
    limit: NEWS_COUNT,
    ...(filters.symbol === "" ? {} : { symbol: [filters.symbol] }),
    ...(filters.source === "" ? {} : { source: filters.source }),
    ...(filters.language === "" ? {} : { language: filters.language }),
    ...(filters.assetClass === "" ? {} : { assetClass: filters.assetClass }),
  };
}

/** Actualités financières (UI-06, OBJ-03), filtrées par source, langue, classe ou instrument. */
export function useNews(filters: NewsFilterValues = NO_NEWS_FILTER) {
  const result = useGetNews(newsParams(filters), {
    query: { refetchInterval: NEWS_REFRESH_MS },
  });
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

/**
 * Actualités des positions d'un portefeuille (tableau de bord, ADR-013 D6) : les titres qui
 * concernent l'un de ces instruments ; rien n'est demandé sans position.
 */
export function usePositionNews(symbols: string[]) {
  const sorted = [...new Set(symbols)].sort();
  const result = useGetNews(
    { limit: POSITION_NEWS_COUNT, symbol: sorted },
    { query: { enabled: sorted.length > 0, refetchInterval: NEWS_REFRESH_MS } },
  );
  const response = result.data?.status === 200 ? result.data.data : null;
  return {
    articles: response?.articles ?? [],
    sources: response?.sources ?? [],
    lastCollectedAt: response?.lastCollectedAt ?? null,
    isLoading: sorted.length > 0 && result.isPending,
    error: result.error,
    retry: () => void result.refetch(),
  };
}

/** Valeurs possibles des filtres : sources et langues des flux actifs. */
export function useNewsFilterChoices() {
  const result = useGetNewsFilters({ query: { staleTime: NEWS_REFRESH_MS } });
  const response = result.data?.status === 200 ? result.data.data : null;
  return { sources: response?.sources ?? [], languages: response?.languages ?? [] };
}
