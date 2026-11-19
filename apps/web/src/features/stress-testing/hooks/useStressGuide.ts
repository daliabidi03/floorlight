import { useGetStressGuide } from "@/shared/lib/api/generated/risk-lab";
import { toProblem } from "@/shared/lib/api/problem";

/** Le guide du stress testing (EXT-69) : chaque question, sa réponse et ses sources. */
export function useStressGuide() {
  const query = useGetStressGuide();
  return {
    guide: query.data?.status === 200 ? query.data.data : null,
    problem: query.error === null ? null : toProblem(query.error),
    // Vrai dès la première réponse, même en erreur, et le reste pendant un nouvel essai
    hasAnswered: query.isFetched,
    retry: () => void query.refetch(),
  };
}
