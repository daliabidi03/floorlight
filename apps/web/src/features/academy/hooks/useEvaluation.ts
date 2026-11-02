import { useQueryClient } from "@tanstack/react-query";

import {
  getGetLearningProgressQueryKey,
  useStartEvaluation,
  useSubmitEvaluation,
} from "@/shared/lib/api/generated/core-api";

/** Tire au sort l'évaluation finale d'un parcours (FOR-08). */
export function useStartEvaluationAction() {
  return useStartEvaluation();
}

/** Envoie les réponses d'une évaluation ; la progression est relue. */
export function useSubmitEvaluationAction() {
  const queryClient = useQueryClient();
  return useSubmitEvaluation({
    mutation: {
      onSuccess: () =>
        queryClient.invalidateQueries({ queryKey: getGetLearningProgressQueryKey() }),
    },
  });
}
