import { useListPublicPlaces } from "@/shared/lib/api/generated/market-engine";

import { SESSION_STALE_TIME_MS, untilNextSessionChange } from "../utils/session-refresh";

/**
 * Places de cotation de la carte (EXT-11) : ville, coordonnées, état de la séance, sans prix (route
 * publique : la page d'accueil la montre aussi aux visiteurs). Relues au prochain changement
 * d'état annoncé par le serveur, sinon chaque minute : une place s'allume à son ouverture réelle.
 */
export function usePublicPlaces() {
  const result = useListPublicPlaces({
    query: {
      staleTime: SESSION_STALE_TIME_MS,
      refetchInterval: (query) =>
        untilNextSessionChange(
          (query.state.data?.status === 200 ? query.state.data.data.places : []).map(
            (place) => place.nextChangeAt,
          ),
        ),
    },
  });
  const data = result.data?.status === 200 ? result.data.data : null;
  return {
    places: data?.places ?? [],
    locationSource: data?.locationSource ?? null,
    isLoading: result.isPending,
    error: result.error,
    retry: () => void result.refetch(),
  };
}
