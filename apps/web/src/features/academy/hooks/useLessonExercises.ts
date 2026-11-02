import { useQueryClient } from "@tanstack/react-query";

import {
  getGetLearningProgressQueryKey,
  getListLessonExercisesQueryKey,
  useCheckExercise,
  useListLessonExercises,
} from "@/shared/lib/api/generated/core-api";

/** Les exercices pratiques d'une leçon et où en est l'élève (FOR-03). */
export function useLessonExercises(slug: string) {
  const query = useListLessonExercises(slug);
  return {
    exercises: query.data?.status === 200 ? query.data.data : null,
    isLoading: query.isPending,
    error: query.error,
    retry: () => void query.refetch(),
  };
}

/** Corrige un exercice sur l'état du compte ; la liste et la progression sont relues. */
export function useCheckExerciseAction(slug: string) {
  const queryClient = useQueryClient();
  return useCheckExercise({
    mutation: {
      onSuccess: () =>
        Promise.all([
          queryClient.invalidateQueries({ queryKey: getListLessonExercisesQueryKey(slug) }),
          queryClient.invalidateQueries({ queryKey: getGetLearningProgressQueryKey() }),
        ]),
    },
  });
}
