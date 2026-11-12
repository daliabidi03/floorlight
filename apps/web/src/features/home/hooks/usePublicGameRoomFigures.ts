import { useGetPublicGameRoomFigures } from "@/shared/lib/api/generated/market-engine";

/** Les niveaux changent avec l'administrateur : relus toutes les 10 minutes au plus. */
const STALE_TIME_MS = 600_000;

/** Les niveaux de la Salle des jeux ouverts aux joueurs, comptés par le serveur (ADR-063 D4). */
export function usePublicGameRoomFigures() {
  const query = useGetPublicGameRoomFigures({ query: { staleTime: STALE_TIME_MS } });
  return {
    figures: query.data?.status === 200 ? query.data.data : null,
    hasError: query.isError,
    retry: () => void query.refetch(),
  };
}
