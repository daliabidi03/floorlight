import { useGetGameRoomLeaderboard } from "@/shared/lib/api/generated/core-api";

/** Le classement de la Salle des jeux (EXT-40), tenu par market-engine, nommé par core-api. */
export function useGameRoomLeaderboard() {
  const query = useGetGameRoomLeaderboard();
  return {
    leaderboard: query.data?.status === 200 ? query.data.data : null,
    isLoading: query.isPending,
    error: query.error,
    retry: () => void query.refetch(),
  };
}
