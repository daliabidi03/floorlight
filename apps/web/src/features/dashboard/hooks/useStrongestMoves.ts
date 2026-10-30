import { useListStrongestMoves } from "@/shared/lib/api/generated/core-api";

/** Candidats relus toutes les 30 secondes : une nouvelle forte variation entre dans la liste. */
const MOVERS_REFRESH_MS = 30_000;
/** Deux fois plus de candidats qu'affichés : les cotations en direct peuvent changer l'ordre. */
const CANDIDATES_PER_SHOWN = 2;

/**
 * Les instruments aux plus fortes variations du jour, choisis par core-api parmi les plus de
 * 1 000 du catalogue (ADR-016) : l'écran ne suit en direct que ceux-là, pas tout le catalogue.
 */
export function useStrongestMoveCandidates(count: number) {
  const result = useListStrongestMoves(
    { count: count * CANDIDATES_PER_SHOWN },
    { query: { refetchInterval: MOVERS_REFRESH_MS } },
  );
  return {
    symbols: result.data?.status === 200 ? result.data.data.map((quote) => quote.symbol) : [],
    isLoading: result.isPending,
    error: result.error,
    retry: () => void result.refetch(),
  };
}
