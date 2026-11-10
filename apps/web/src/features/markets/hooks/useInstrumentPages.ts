import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";

import { pageInstruments } from "@/shared/lib/api/generated/market-engine";
import { ApiError } from "@/shared/lib/api/http-client";

import { type CatalogueQuery, pageParamsOf } from "../utils/catalogue-query";

/** 100 instruments par page : quelques écrans de défilement, une réponse légère. */
export const INSTRUMENT_PAGE_SIZE = 100;
/**
 * Le catalogue change rarement, mais les comptes « ouvert maintenant » et le sens du jour suivent
 * la séance : une page est relue après une minute.
 */
const PAGES_STALE_TIME_MS = 60_000;

/**
 * Pages d'instruments filtrées par le serveur (ADR-016 D9) : la page suivante n'est demandée
 * qu'à l'approche de la fin de la liste. Les options des filtres et leurs comptes viennent de la
 * première page.
 */
export function useInstrumentPages(query: CatalogueQuery) {
  const params = pageParamsOf(query);
  const result = useInfiniteQuery({
    queryKey: ["/api/v1/market/instruments/page", params],
    queryFn: async ({ pageParam, signal }) => {
      const response = await pageInstruments(
        { ...params, page: pageParam, size: INSTRUMENT_PAGE_SIZE },
        { signal },
      );
      // Le client lève déjà ApiError hors 2xx ; le type, lui, connaît aussi les autres statuts
      if (response.status !== 200) {
        throw new ApiError(response.status, response.data, null);
      }
      return response.data;
    },
    initialPageParam: 0,
    getNextPageParam: (last) =>
      (last.page + 1) * last.size < last.totalCount ? last.page + 1 : undefined,
    staleTime: PAGES_STALE_TIME_MS,
    // Pendant qu'un nouveau filtre se charge, la liste précédente reste affichée (pas de saut)
    placeholderData: keepPreviousData,
  });
  const first = result.data?.pages[0];
  return {
    instruments: result.data?.pages.flatMap((page) => page.items) ?? [],
    totalCount: first?.totalCount ?? 0,
    facets: first?.facets ?? null,
    /** Part du catalogue entier dont la valeur est réelle (EXT-60) ; null avant la réponse. */
    realShare: first?.realShare ?? null,
    isLoading: result.isPending,
    isRefreshing: result.isPlaceholderData,
    error: result.error,
    hasNextPage: result.hasNextPage,
    isFetchingNextPage: result.isFetchingNextPage,
    fetchNextPage: () => void result.fetchNextPage(),
    retry: () => void result.refetch(),
  };
}
