import { keepPreviousData, useQueryClient } from "@tanstack/react-query";

import {
  getListManagedStressScenariosQueryKey,
  getListStressScenariosQueryKey,
  getListStressThresholdsQueryKey,
  type IndicatorCode,
  type ScenarioRequest,
  useCreateSharedStressScenario,
  useListManagedStressScenarios,
  useListStressThresholds,
  useSetStressScenarioStatus,
  useSetStressThreshold,
  useUpdateSharedStressScenario,
} from "@/shared/lib/api/generated/risk-lab";
import { toProblem } from "@/shared/lib/api/problem";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";

/** Le texte cherché part au serveur 250 ms après la dernière touche. */
const TEXT_DELAY_MS = 250;

/** Les modèles, les crises et les scénarios partagés, archivés compris (ADM-05). */
export function useManagedStressScenarios(query: string) {
  const settled = useDebouncedValue(query.trim(), TEXT_DELAY_MS);
  const list = useListManagedStressScenarios(settled === "" ? undefined : { query: settled }, {
    query: { placeholderData: keepPreviousData },
  });
  return {
    scenarios: list.data?.status === 200 ? list.data.data : null,
    problem: list.error === null ? null : toProblem(list.error),
    retry: () => void list.refetch(),
  };
}

/** Publier, modifier, archiver ; la liste et les scénarios des analystes se relisent ensuite. */
export function useStressScenarioChanges(onSaved: () => void) {
  const queryClient = useQueryClient();
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: getListManagedStressScenariosQueryKey() }),
      queryClient.invalidateQueries({ queryKey: getListStressScenariosQueryKey() }),
    ]);
  const finish = async () => {
    await refresh();
    onSaved();
  };
  const create = useCreateSharedStressScenario({ mutation: { onSuccess: finish } });
  const update = useUpdateSharedStressScenario({ mutation: { onSuccess: finish } });
  const status = useSetStressScenarioStatus({ mutation: { onSuccess: refresh } });
  const error = create.error ?? update.error ?? status.error;
  return {
    save: (data: ScenarioRequest, existingCode: string | null) => {
      if (existingCode === null) {
        create.mutate({ data });
      } else {
        update.mutate({ code: existingCode, data });
      }
    },
    isSaving: create.isPending || update.isPending,
    setArchived: (code: string, isArchived: boolean) => {
      status.mutate({ code, data: { isArchived } });
    },
    pendingStatusCode: status.isPending ? status.variables.code : null,
    problem: error === null ? null : toProblem(error).detail,
  };
}

/** Les seuils des zones, indicateur par indicateur (ST-MDL-04). */
export function useStressThresholds() {
  const query = useListStressThresholds();
  return {
    thresholds: query.data?.status === 200 ? query.data.data : null,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}

/** Régler les seuils d'un indicateur ; le tableau se relit ensuite. */
export function useStressThresholdChange(onSaved: () => void) {
  const queryClient = useQueryClient();
  const mutation = useSetStressThreshold({
    mutation: {
      onSuccess: async () => {
        await queryClient.invalidateQueries({ queryKey: getListStressThresholdsQueryKey() });
        onSaved();
      },
    },
  });
  return {
    save: (code: IndicatorCode, orange: number, red: number) => {
      mutation.mutate({ code, data: { orange, red } });
    },
    isSaving: mutation.isPending,
    problem: mutation.error === null ? null : toProblem(mutation.error).detail,
  };
}
