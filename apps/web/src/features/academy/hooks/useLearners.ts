import {
  useGetClassroomOverview,
  useGetLearnerProgress,
  useListLearners,
} from "@/shared/lib/api/generated/core-api";

/** Les élèves et le résumé de leur apprentissage, pour le formateur (ADR-027 D5). */
export function useLearners() {
  const query = useListLearners();
  return {
    learners: query.data?.status === 200 ? query.data.data.learners : null,
    error: query.error,
    retry: () => void query.refetch(),
  };
}

/** La progression d'un élève suivi : la même que celle qu'il voit (FOR-07). */
export function useLearnerProgress(userId: string) {
  const query = useGetLearnerProgress(userId);
  return {
    progress: query.data?.status === 200 ? query.data.data : null,
    isLoading: query.isPending,
    error: query.error,
    retry: () => void query.refetch(),
  };
}

/**
 * La classe en un coup d'œil (EXT-126), calculée par core-api : apprenants, actifs sur sa fenêtre,
 * en difficulté. Les indicateurs du Suivi des apprenants ne viennent que d'ici (EXT-239 § 7.3).
 */
export function useClassroomOverview() {
  const query = useGetClassroomOverview();
  return {
    overview: query.data?.status === 200 ? query.data.data : null,
    error: query.error,
    retry: () => void query.refetch(),
  };
}
