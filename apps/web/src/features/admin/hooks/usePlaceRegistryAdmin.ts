import { useMarketStatuses } from "@/features/markets/hooks/useMarketStatuses";
import { usePlaceRegistry } from "@/features/markets/hooks/usePlaceRegistry";
import { dailyHours } from "@/features/markets/utils/trading-hours";
import {
  type AdminPlaceResponse,
  type SessionState,
  useListAllRegisteredPlaces,
} from "@/shared/lib/api/generated/market-engine";

/** Une place du registre, avec son fuseau, ses heures et sa séance quand ils sont connus. */
export interface RegistryRow extends AdminPlaceResponse {
  timezone: string | null;
  /** Heures d'un jour ordinaire, en heure locale. */
  hours: string | null;
  sessionState: SessionState | null;
}

/**
 * Tout le registre des places, avec celles qui ne paraissent pas au public (EXT-66). Le fuseau et
 * la séance viennent du registre public, les heures du marché du catalogue : une place sans
 * horaires connus le dit, jamais « fermée » par défaut (EXT-24).
 */
export function usePlaceRegistryAdmin() {
  const result = useListAllRegisteredPlaces();
  const { registry } = usePlaceRegistry();
  const { markets } = useMarketStatuses();
  const places = result.data?.status === 200 ? result.data.data : null;
  const publicPlaces = new Map((registry?.places ?? []).map((place) => [place.mic, place]));
  const marketsByCode = new Map(markets.map((market) => [market.code, market]));
  return {
    places:
      places?.map((place): RegistryRow => {
        const market = place.marketCode === null ? undefined : marketsByCode.get(place.marketCode);
        const known = publicPlaces.get(place.mic);
        return {
          ...place,
          timezone: known?.timezone ?? market?.timezone ?? null,
          hours: market === undefined ? null : dailyHours(market.sessions),
          sessionState: known?.sessionState ?? market?.sessionState ?? null,
        };
      }) ?? null,
    isLoading: result.isPending,
    error: result.error,
    retry: () => void result.refetch(),
  };
}
