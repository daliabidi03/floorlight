import { useQueryClient } from "@tanstack/react-query";

import {
  type AssetAnalysisRequestKind,
  getListAssetAnalysesQueryKey,
  useGetAssetAnalysis,
  useKeepAssetAnalysis,
  useListAssetAnalyses,
} from "@/shared/lib/api/generated/ai-service";
import { toProblem } from "@/shared/lib/api/problem";
import { useToastStore } from "@/shared/ui/toast-store";

const KEPT_LABELS: Record<AssetAnalysisRequestKind, string> = {
  MARKET_SIGNALS: "Signaux gardés",
  ASSET_SCORE: "Note gardée",
};

/** Mes signaux et notes gardés (UI-09), rouvrables tels qu'ils étaient affichés. */
export function useAssetAnalyses(isEnabled: boolean) {
  const query = useListAssetAnalyses({ query: { enabled: isEnabled } });
  return {
    analyses: query.data?.status === 200 ? query.data.data : null,
    error: query.error,
    retry: () => void query.refetch(),
  };
}

export function useAssetAnalysis(analysisId: string | null) {
  const query = useGetAssetAnalysis(analysisId ?? "", {
    query: { enabled: analysisId !== null },
  });
  return {
    analysis: query.data?.status === 200 ? query.data.data : null,
    error: query.error,
    retry: () => void query.refetch(),
  };
}

/** Garder les signaux ou la note affichés dans « Mes analyses ». */
export function useKeepAsset(kind: AssetAnalysisRequestKind) {
  const queryClient = useQueryClient();
  const notify = useToastStore((state) => state.notify);
  const mutation = useKeepAssetAnalysis({
    mutation: {
      onSuccess: () => {
        notify({
          tone: "success",
          title: KEPT_LABELS[kind],
          description: "Retrouvez-les, tels qu'ils sont affichés, dans « Mes analyses ».",
        });
        return queryClient.invalidateQueries({ queryKey: getListAssetAnalysesQueryKey() });
      },
      onError: (error) => {
        notify({
          tone: "error",
          title: "Rien n'a été gardé",
          description: toProblem(error).detail,
        });
      },
    },
  });
  return {
    keep: (symbol: string) => {
      mutation.mutate({ data: { symbol, kind } });
    },
    isKeeping: mutation.isPending,
  };
}
