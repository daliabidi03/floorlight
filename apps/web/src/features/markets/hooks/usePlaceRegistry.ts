import {
  useGetRegisteredPlace,
  useListRegisteredPlaces,
} from "@/shared/lib/api/generated/market-engine";

/** Le registre change avec une construction ; l'état des séances, lui, est relu chaque minute. */
const REFRESH_MS = 60_000;

/** Toutes les places du monde (EXT-24) : des faits publics, sans aucun prix. */
export function usePlaceRegistry(isEnabled = true) {
  const query = useListRegisteredPlaces({
    query: { enabled: isEnabled, refetchInterval: REFRESH_MS },
  });
  return {
    registry: query.data?.status === 200 ? query.data.data : null,
    error: query.error,
    retry: () => void query.refetch(),
  };
}

/** Une place : horaires et jours fermés s'ils sont connus, indice et composants. */
export function useRegisteredPlace(mic: string) {
  const query = useGetRegisteredPlace(mic, { query: { refetchInterval: REFRESH_MS } });
  return {
    detail: query.data?.status === 200 ? query.data.data : null,
    isLoading: query.isPending,
    error: query.error,
    retry: () => void query.refetch(),
  };
}
