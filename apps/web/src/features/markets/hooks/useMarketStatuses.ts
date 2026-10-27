import { useListMarkets } from "@/shared/lib/api/generated/market-engine";

/** Au plus une minute entre deux lectures, et une lecture juste après chaque changement d'état. */
const MAX_REFRESH_INTERVAL_MS = 60_000;
const AFTER_CHANGE_DELAY_MS = 1_000;

/**
 * Places de cotation et leur état (Pré-ouverture / Séance / Clôture), calculé par le serveur.
 * Relu automatiquement au prochain changement d'état annoncé, sinon chaque minute.
 */
export function useMarketStatuses() {
  const result = useListMarkets({
    query: {
      staleTime: MAX_REFRESH_INTERVAL_MS,
      refetchInterval: (query) => {
        const markets = query.state.data?.status === 200 ? query.state.data.data : [];
        const nextChanges = markets.map((market) => Date.parse(market.nextChangeAt) - Date.now());
        const untilNextChange = Math.min(MAX_REFRESH_INTERVAL_MS, ...nextChanges);
        return Math.max(AFTER_CHANGE_DELAY_MS, untilNextChange + AFTER_CHANGE_DELAY_MS);
      },
    },
  });
  return {
    markets: result.data?.status === 200 ? result.data.data : [],
    isLoading: result.isPending,
    error: result.error,
    retry: () => void result.refetch(),
  };
}
