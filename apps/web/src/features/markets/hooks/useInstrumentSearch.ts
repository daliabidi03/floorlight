import { keepPreviousData } from "@tanstack/react-query";

import { useSearchPublicInstruments } from "@/shared/lib/api/generated/market-engine";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";

/** Une recherche par frappe, une fois la saisie arrêtée 150 ms. */
const TYPING_PAUSE_MS = 150;
const SEARCH_HITS = 8;

/**
 * Recherche intelligente du catalogue (ADR-022 D5), faite par le serveur : symbole, nom, ISIN ou
 * secteur, sans accents, fautes de frappe tolérées, résultats classés. Faits publics seulement :
 * la même recherche sert au visiteur et à l'utilisateur connecté.
 */
export function useInstrumentSearch(query: string) {
  const settled = useDebouncedValue(query.trim(), TYPING_PAUSE_MS);
  const result = useSearchPublicInstruments(
    { q: settled, limit: SEARCH_HITS },
    { query: { enabled: settled.length > 0, placeholderData: keepPreviousData } },
  );
  const hits = settled.length > 0 && result.data?.status === 200 ? result.data.data : [];
  return {
    hits,
    isSearching: settled !== query.trim() || (settled.length > 0 && result.isFetching),
    error: result.error,
  };
}
