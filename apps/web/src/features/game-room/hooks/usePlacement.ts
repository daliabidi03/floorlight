import { useQueryClient } from "@tanstack/react-query";

import {
  getGetGameRoomQueryKey,
  type PlacementAnswerRequest,
  useGetPlacementTest,
  useSubmitPlacementTest,
} from "@/shared/lib/api/generated/market-engine";

/**
 * Le test de niveau (EXT-249) : ses questions, l'envoi des réponses et leur correction. Le test
 * n'est pas relu pendant qu'on y répond : le tirage affiché reste celui qui sera corrigé.
 */
export function usePlacement() {
  const queryClient = useQueryClient();
  const query = useGetPlacementTest({
    query: { gcTime: 0, refetchOnWindowFocus: false, refetchOnReconnect: false },
  });
  const mutation = useSubmitPlacementTest({
    mutation: {
      onSuccess: () => {
        // La salle relue de zéro : elle s'ouvre directement sur le chapitre du départ
        queryClient.removeQueries({ queryKey: getGetGameRoomQueryKey() });
      },
    },
  });
  return {
    test: query.data?.status === 200 ? query.data.data : null,
    isLoading: query.isPending,
    error: query.error,
    retry: () => void query.refetch(),
    submit: (answers: PlacementAnswerRequest[]) => {
      mutation.mutate({ data: { answers } });
    },
    isSubmitting: mutation.isPending,
    submitError: mutation.error,
    correction: mutation.data?.status === 201 ? mutation.data.data : null,
  };
}
