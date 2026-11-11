import { useGetModelsGuide } from "@/shared/lib/api/generated/ai-service";
import { toProblem } from "@/shared/lib/api/problem";

/** Le guide ne change qu'avec le code d'ai-service : une lecture par session suffit. */
const GUIDE_STALE_MS = Number.POSITIVE_INFINITY;

/** Pourquoi la page Modèles d'IA, quand s'en servir, et les critères de choix (EXT-80). */
export function useModelsGuide() {
  const query = useGetModelsGuide({ query: { staleTime: GUIDE_STALE_MS } });
  return {
    guide: query.data?.status === 200 ? query.data.data : null,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}
