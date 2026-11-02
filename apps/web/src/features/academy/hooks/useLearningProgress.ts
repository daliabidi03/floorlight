import { useGetLearningProgress } from "@/shared/lib/api/generated/core-api";

/** Ma progression (FOR-07) : parcours, scores, compétences acquises, activité. */
export function useLearningProgress() {
  const query = useGetLearningProgress();
  return {
    progress: query.data?.status === 200 ? query.data.data : null,
    isLoading: query.isPending,
    error: query.error,
    retry: () => void query.refetch(),
  };
}
