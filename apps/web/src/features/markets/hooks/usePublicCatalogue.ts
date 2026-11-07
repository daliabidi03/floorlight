import { keepPreviousData } from "@tanstack/react-query";

import { usePagePublicInstruments } from "@/shared/lib/api/generated/market-engine";

import type { CatalogueQuery } from "../utils/catalogue-query";

/** Les cours affichables suivent le direct : la page est relue toutes les 15 secondes. */
const REFRESH_MS = 15_000;
export const PUBLIC_PAGE_SIZE = 25;

/** Une page du catalogue vue par un visiteur (ADR-029 D2) : aucun cours de fournisseur tiers. */
export function usePublicCatalogue(query: CatalogueQuery, page: number) {
  const result = usePagePublicInstruments(
    {
      ...(query.assetClass === null ? {} : { assetClass: query.assetClass }),
      ...(query.marketCode === null ? {} : { marketCode: query.marketCode }),
      ...(query.sector === null ? {} : { sector: query.sector }),
      ...(query.currency === null ? {} : { currency: query.currency }),
      ...(query.text === "" ? {} : { query: query.text }),
      isTradableNow: query.isTradableNow,
      ...(query.sort === null ? {} : { sort: query.sort.column, order: query.sort.direction }),
      page,
      size: PUBLIC_PAGE_SIZE,
    },
    { query: { refetchInterval: REFRESH_MS, placeholderData: keepPreviousData } },
  );
  return {
    catalogue: result.data?.status === 200 ? result.data.data : null,
    isUpdating: result.isFetching && result.isPlaceholderData,
    error: result.error,
    retry: () => void result.refetch(),
  };
}
