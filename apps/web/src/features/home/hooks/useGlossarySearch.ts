import { useGetGlossary } from "@/shared/lib/api/generated/core-api";
import { normalizeForSearch } from "@/shared/lib/search-text";

/** Notions montrées tant que le visiteur ne cherche rien : celles des chapitres précédents. */
const FEATURED_CODES = ["bid-ask-spread", "slippage", "value-at-risk", "risk-light"];
const MAX_RESULTS = 4;

/**
 * Recherche dans le glossaire central (EXT-08), lu une seule fois par la page comme les bulles
 * « C'est quoi ? » : sur le nom de la notion et sa définition, sans tenir compte des accents.
 */
export function useGlossarySearch(query: string, isEnabled: boolean) {
  const glossary = useGetGlossary({
    query: { enabled: isEnabled, staleTime: Infinity, gcTime: Infinity },
  });
  const terms = glossary.data?.status === 200 ? glossary.data.data.terms : [];
  const wanted = normalizeForSearch(query);
  const matches =
    wanted === ""
      ? FEATURED_CODES.flatMap((code) => terms.filter((term) => term.code === code))
      : terms.filter((term) =>
          normalizeForSearch(`${term.term} ${term.definition}`).includes(wanted),
        );
  return {
    totalCount: terms.length,
    matchCount: matches.length,
    results: matches.slice(0, MAX_RESULTS),
    isLoading: isEnabled && glossary.isPending,
    hasError: glossary.isError,
    retry: () => {
      void glossary.refetch();
    },
  };
}
