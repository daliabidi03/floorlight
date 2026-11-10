import { useListAllRegisteredPlaces } from "@/shared/lib/api/generated/market-engine";

/** Tout le registre des places, avec celles qui ne paraissent pas au public (EXT-66). */
export function usePlaceRegistryAdmin() {
  const result = useListAllRegisteredPlaces();
  return {
    places: result.data?.status === 200 ? result.data.data : null,
    isLoading: result.isPending,
    error: result.error,
    retry: () => void result.refetch(),
  };
}
