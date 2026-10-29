import { useListMarkets } from "@/shared/lib/api/generated/market-engine";

import { SESSION_STALE_TIME_MS, untilNextSessionChange } from "../utils/session-refresh";

/**
 * Places de cotation et leur état (Pré-ouverture / Séance / Clôture), calculé par le serveur.
 * Relu automatiquement au prochain changement d'état annoncé, sinon chaque minute.
 */
export function useMarketStatuses() {
  const result = useListMarkets({
    query: {
      staleTime: SESSION_STALE_TIME_MS,
      refetchInterval: (query) =>
        untilNextSessionChange(
          (query.state.data?.status === 200 ? query.state.data.data : []).map(
            (market) => market.nextChangeAt,
          ),
        ),
    },
  });
  return {
    markets: result.data?.status === 200 ? result.data.data : [],
    isLoading: result.isPending,
    error: result.error,
    retry: () => void result.refetch(),
  };
}
