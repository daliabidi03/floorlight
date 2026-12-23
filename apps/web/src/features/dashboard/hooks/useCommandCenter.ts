import { useGetCommandCenter } from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";

/** Le cache du serveur dure 15 s : relire plus tôt ne rapporterait rien. */
const STALE_MS = 15_000;
/** Le Command Center se relit seul chaque minute ; les cours, eux, arrivent en direct. */
const REFRESH_MS = 60_000;

/**
 * Le Command Center en une lecture (EXT-243, B.7) : marchés, position, Radar, prochaine étape et
 * espace d'intelligence. `portfolioId` : le portefeuille affiché ; sinon le plus ancien.
 */
export function useCommandCenter(portfolioId: string | null) {
  const query = useGetCommandCenter(portfolioId === null ? undefined : { portfolioId }, {
    query: { staleTime: STALE_MS, refetchInterval: REFRESH_MS },
  });
  return {
    center: query.data?.status === 200 ? query.data.data : null,
    isLoading: query.isPending,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}
