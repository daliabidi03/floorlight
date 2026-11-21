import { keepPreviousData } from "@tanstack/react-query";

import {
  type GetNewsParams,
  useGetNews,
  useGetNewsFilters,
} from "@/shared/lib/api/generated/market-engine";

import { type NewsFilterValues, NO_NEWS_FILTER } from "../utils/news";

/** Les flux sont lus toutes les 15 minutes : relire toutes les 5 minutes suffit. */
const NEWS_REFRESH_MS = 300_000;
export const NEWS_COUNT = 12;
/** Le moteur rend 100 titres au plus par lecture. */
export const MAX_NEWS_COUNT = 100;
const POSITION_NEWS_COUNT = 6;

/** Paramètres de la requête : seuls les filtres choisis sont envoyés. */
function newsParams(filters: NewsFilterValues, limit: number): GetNewsParams {
  return {
    limit,
    ...(filters.symbols.length === 0 ? {} : { symbol: filters.symbols }),
    ...(filters.source === "" ? {} : { source: filters.source }),
    ...(filters.language === "" ? {} : { language: filters.language }),
    ...(filters.assetClass === "" ? {} : { assetClass: filters.assetClass }),
    ...(filters.period === "" ? {} : { period: filters.period }),
    ...(filters.title.trim() === "" ? {} : { title: filters.title.trim() }),
  };
}

/**
 * Actualités financières (UI-06, OBJ-03), filtrées par source, langue, classe, instrument,
 * période ou texte du titre ; les `limit` plus récentes.
 */
export function useNews(
  filters: NewsFilterValues = NO_NEWS_FILTER,
  limit = NEWS_COUNT,
  isCacheFirst = false,
) {
  const result = useGetNews(newsParams(filters, limit), {
    query: {
      refetchInterval: NEWS_REFRESH_MS,
      // Une liste de titres qui en accompagne une autre (Marchés, EXT-226) lit le cache, déjà frais
      staleTime: isCacheFirst ? NEWS_REFRESH_MS : 0,
      placeholderData: keepPreviousData,
    },
  });
  const response = result.data?.status === 200 ? result.data.data : null;
  return {
    articles: response?.articles ?? [],
    sources: response?.sources ?? [],
    lastCollectedAt: response?.lastCollectedAt ?? null,
    isLoading: result.isPending,
    isRefreshing: result.isPlaceholderData,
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
