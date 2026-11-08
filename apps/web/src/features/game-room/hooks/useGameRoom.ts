import { useGetGameRoom } from "@/shared/lib/api/generated/market-engine";

/** Les chapitres et les niveaux, ce qui est ouvert et réussi, et mon score cumulé. */
export function useGameRoom() {
  const query = useGetGameRoom();
  return {
    room: query.data?.status === 200 ? query.data.data : null,
    isLoading: query.isPending,
    error: query.error,
    retry: () => void query.refetch(),
  };
}
