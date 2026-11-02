import { useQueryClient } from "@tanstack/react-query";

import {
  getGetLearningProgressQueryKey,
  useGetLessonQuiz,
  useSubmitLessonQuiz,
} from "@/shared/lib/api/generated/core-api";

/** Le quiz d'une leçon, sans les bonnes réponses (FOR-08). */
export function useLessonQuiz(slug: string) {
  const query = useGetLessonQuiz(slug);
  return {
    quiz: query.data?.status === 200 ? query.data.data : null,
    isLoading: query.isPending,
    error: query.error,
    retry: () => void query.refetch(),
  };
}

/** Envoie les réponses ; la correction vient du serveur, et la progression est relue. */
export function useSubmitLessonQuizAction() {
  const queryClient = useQueryClient();
  return useSubmitLessonQuiz({
    mutation: {
      onSuccess: () =>
        queryClient.invalidateQueries({ queryKey: getGetLearningProgressQueryKey() }),
    },
  });
}
