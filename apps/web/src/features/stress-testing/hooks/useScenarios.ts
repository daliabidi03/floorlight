import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useState } from "react";

import {
  getListStressScenariosQueryKey,
  getRankStressScenariosQueryKey,
  type ScenarioRequest,
  useDeleteStressScenario,
  useListShockBounds,
  useRankStressScenarios,
  useSaveStressScenario,
  useStartScenarioGeneration,
} from "@/shared/lib/api/generated/risk-lab";
import { toProblem } from "@/shared/lib/api/problem";

/** Ce que chaque curseur de l'éditeur peut valoir (ST-SCN-01). */
export function useShockBounds() {
  const query = useListShockBounds();
  return { bounds: query.data?.status === 200 ? query.data.data : null };
}

/** Enregistrer ou retirer un scénario : la liste et les classements se relisent. */
export function useScenarioChanges() {
  const queryClient = useQueryClient();
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: getListStressScenariosQueryKey() }),
      queryClient.invalidateQueries({ queryKey: getRankStressScenariosQueryKey("") }),
    ]);
  const save = useSaveStressScenario({ mutation: { onSuccess: refresh } });
  const remove = useDeleteStressScenario({ mutation: { onSuccess: refresh } });
  return {
    save: (data: ScenarioRequest) => {
      save.mutate({ data });
    },
    isSaving: save.isPending,
    saveProblem: save.error === null ? null : toProblem(save.error),
    isSaved: save.isSuccess,
    remove: (scenarioId: string) => {
      remove.mutate({ scenarioId });
    },
  };
}

/** Les scénarios classés pour une banque (ST-SCN-11). */
export function useScenarioRanking(bankCode: string) {
  const query = useRankStressScenarios(bankCode);
  return {
    ranking: query.data?.status === 200 ? query.data.data : null,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}

/** Générer un scénario : un calcul long, suivi par son job (ST-SCN-02). */
export function useScenarioGeneration() {
  const queryClient = useQueryClient();
  const [jobId, setJobId] = useState<string | null>(null);
  const mutation = useStartScenarioGeneration({
    mutation: {
      onSuccess: (response) => {
        if (response.status === 202) {
          setJobId(response.data.jobId);
        }
      },
    },
  });
  const refresh = useCallback(
    () => void queryClient.invalidateQueries({ queryKey: getListStressScenariosQueryKey() }),
    [queryClient],
  );
  return {
    generate: (bankCode: string, kind: "MONTE_CARLO" | "REVERSE", threshold: number | null) => {
      mutation.mutate({ data: { bankCode, kind, threshold } });
    },
    isStarting: mutation.isPending,
    problem: mutation.error === null ? null : toProblem(mutation.error),
    jobId,
    refresh,
  };
}
