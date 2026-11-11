import { useGetAiGuide } from "@/shared/lib/api/generated/ai-service";
import { toProblem } from "@/shared/lib/api/problem";

/** Le guide ne change qu'avec le code d'ai-service : une lecture par session suffit. */
const GUIDE_STALE_MS = Number.POSITIVE_INFINITY;

/** Quelle IA, ses cinq modèles et les seuils de ses signaux (EXT-73), lu à la première ouverture. */
export function useAiGuide({ isEnabled }: { isEnabled: boolean }) {
  const query = useGetAiGuide({ query: { staleTime: GUIDE_STALE_MS, enabled: isEnabled } });
  return {
    guide: query.data?.status === 200 ? query.data.data : null,
    isLoading: isEnabled && query.isPending,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}
