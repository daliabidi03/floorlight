import { useGetArenaGuide } from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";

/** Le guide ne change qu'avec le code de core-api : une lecture par session suffit. */
const GUIDE_STALE_MS = Number.POSITIVE_INFINITY;

/** Ce qu'est l'Arène, comment elle marche, pourquoi chaque choix, et chaque onglet (EXT-83). */
export function useArenaGuide() {
  const query = useGetArenaGuide({ query: { staleTime: GUIDE_STALE_MS } });
  return {
    guide: query.data?.status === 200 ? query.data.data : null,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}
