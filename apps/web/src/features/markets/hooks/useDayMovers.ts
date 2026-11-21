import type { DayMove } from "@/shared/lib/api/generated/market-engine";
import { usePageInstruments } from "@/shared/lib/api/generated/market-engine";

/** Cinq lignes par liste : la colonne de veille reste à la hauteur du catalogue. */
export const MOVERS_COUNT = 5;
/** Comme les pages du catalogue : le sens du jour suit la séance, relu après une minute. */
const MOVERS_STALE_TIME_MS = 60_000;

/**
 * Les plus fortes hausses (UP) ou baisses (DOWN) du jour (EXT-226), triées par le serveur sur la
 * variation depuis la clôture de la veille (EXT-22) : une page de 5, sans autre filtre. La réponse
 * donne aussi la part réelle du catalogue entier (EXT-60), lue par la vue d'ensemble.
 */
export function useDayMovers(dayMove: DayMove) {
  const result = usePageInstruments(
    {
      dayMove,
      sort: "DAY_CHANGE",
      order: dayMove === "UP" ? "DESC" : "ASC",
      page: 0,
      size: MOVERS_COUNT,
    },
    { query: { staleTime: MOVERS_STALE_TIME_MS } },
  );
  const response = result.data?.status === 200 ? result.data.data : null;
  return {
    instruments: response?.items ?? [],
    realShare: response?.realShare ?? null,
    isLoading: result.isPending,
    error: result.error,
    retry: () => void result.refetch(),
  };
}
