import { useQueryClient } from "@tanstack/react-query";

import {
  type CreateModelPortfolioRequest,
  getListModelPortfoliosQueryKey,
  useCreateModelPortfolio,
  useGetModelPortfolioRisk,
  useListModelPortfolios,
  usePublishModelPortfolio,
  useUnpublishModelPortfolio,
} from "@/shared/lib/api/generated/core-api";
import { toProblem } from "@/shared/lib/api/problem";

/** Les portefeuilles modèles publiés, plus les miens si je structure (EXT-145). */
export function useModelPortfolios() {
  const query = useListModelPortfolios();
  return {
    models: query.data?.status === 200 ? query.data.data : null,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}

/** Le risque d'un modèle, mesuré sur un nominal de 100 000 par market-engine. */
export function useModelRisk(modelId: string) {
  const query = useGetModelPortfolioRisk(modelId, { query: { staleTime: 60_000 } });
  return {
    risk: query.data?.status === 200 ? query.data.data : null,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}

/** Construire un modèle, le publier ou retirer sa publication (audité côté core-api). */
export function useModelPortfolioActions() {
  const queryClient = useQueryClient();
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: getListModelPortfoliosQueryKey() });
  };
  const create = useCreateModelPortfolio({ mutation: { onSuccess: refresh } });
  const publish = usePublishModelPortfolio({ mutation: { onSuccess: refresh } });
  const unpublish = useUnpublishModelPortfolio({ mutation: { onSuccess: refresh } });
  const publicationError = publish.error ?? unpublish.error;
  return {
    create: (data: CreateModelPortfolioRequest, onCreated: () => void) => {
      create.mutate({ data }, { onSuccess: onCreated });
    },
    isCreating: create.isPending,
    createProblem: create.error === null ? null : toProblem(create.error),
    resetCreate: create.reset,
    setPublished: (modelId: string, isPublished: boolean) => {
      if (isPublished) {
        publish.mutate({ modelId });
      } else {
        unpublish.mutate({ modelId });
      }
    },
    isPublishing: publish.isPending || unpublish.isPending,
    publicationProblem: publicationError === null ? null : toProblem(publicationError),
  };
}
