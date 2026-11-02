import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import {
  getGetLearningProgressQueryKey,
  useMarkLessonRead as useMarkLessonReadMutation,
} from "@/shared/lib/api/generated/core-api";

/**
 * Note la lecture d'une leçon à son ouverture (FOR-07) : le serveur ne garde que la première. Un
 * échec reste dans l'état de la requête : la leçon s'affiche quand même, sans message de plus.
 */
export function useMarkLessonRead(slug: string, isLoaded: boolean) {
  const queryClient = useQueryClient();
  const { mutate } = useMarkLessonReadMutation({
    mutation: {
      onSuccess: () =>
        queryClient.invalidateQueries({ queryKey: getGetLearningProgressQueryKey() }),
    },
  });
  useEffect(() => {
    if (isLoaded) {
      mutate({ slug });
    }
  }, [slug, isLoaded, mutate]);
}
