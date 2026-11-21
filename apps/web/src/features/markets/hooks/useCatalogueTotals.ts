import { usePageInstruments } from "@/shared/lib/api/generated/market-engine";

/** Les totaux changent avec le catalogue, rarement : comme le catalogue, relus après 5 minutes. */
const TOTALS_STALE_TIME_MS = 5 * 60_000;

/**
 * Les totaux du catalogue entier (EXT-226) : une page d'une ligne, sans filtre, dont le serveur
 * joint le nombre d'instruments, les comptes par classe et par secteur, et la part réelle (EXT-60).
 * La vue d'ensemble de Marchés s'en sert sans lire les 1 105 instruments.
 */
export function useCatalogueTotals() {
  const result = usePageInstruments(
    { page: 0, size: 1 },
    { query: { staleTime: TOTALS_STALE_TIME_MS } },
  );
  const response = result.data?.status === 200 ? result.data.data : null;
  return {
    totals:
      response === null
        ? null
        : {
            instrumentCount: response.totalCount,
            assetClasses: response.facets.assetClasses,
            sectors: response.facets.sectors,
            realShare: response.realShare ?? null,
          },
    isLoading: result.isPending,
  };
}
