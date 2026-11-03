import { keepPreviousData, useQueryClient } from "@tanstack/react-query";

import {
  getListManagedScenariosQueryKey,
  getListScenariosQueryKey,
  type ScenarioDefinitionSchemaInput,
  useCreateScenario,
  useGetManagedScenario,
  useListManagedScenarios,
  useSetScenarioStatus,
  useUpdateScenario,
} from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";

/** Le texte cherché part au serveur 250 ms après la dernière touche. */
const TEXT_DELAY_MS = 250;

/** Les scénarios de marché, archivés compris, cherchés par code ou titre (ADM-10). */
export function useManagedScenarios(query: string) {
  const settled = useDebouncedValue(query.trim(), TEXT_DELAY_MS);
  const list = useListManagedScenarios(settled === "" ? undefined : { query: settled }, {
    query: { placeholderData: keepPreviousData },
  });
  return {
    scenarios: list.data?.status === 200 ? list.data.data : null,
    error: list.error,
    retry: () => void list.refetch(),
  };
}

/** La définition complète d'un scénario, pour le modifier ou en partir. */
export function useManagedScenario(code: string | null) {
  const query = useGetManagedScenario(code ?? "", { query: { enabled: code !== null } });
  return {
    scenario: query.data?.status === 200 ? query.data.data : null,
    error: query.error,
  };
}

/** Créer, modifier, archiver ou rétablir ; la liste et les scénarios jouables se relisent ensuite. */
export function useScenarioChanges(onSaved: () => void) {
  const queryClient = useQueryClient();
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: getListManagedScenariosQueryKey() });
    void queryClient.invalidateQueries({ queryKey: getListScenariosQueryKey() });
  };
  const create = useCreateScenario({
    mutation: {
      onSuccess: () => {
        refresh();
        onSaved();
      },
    },
  });
  const update = useUpdateScenario({
    mutation: {
      onSuccess: () => {
        refresh();
        onSaved();
      },
    },
  });
  const status = useSetScenarioStatus({ mutation: { onSuccess: refresh } });
  const error = create.error ?? update.error ?? status.error;
  return {
    save: (definition: ScenarioDefinitionSchemaInput, existingCode: string | null) => {
      if (existingCode === null) {
        create.mutate({ data: definition });
      } else {
        update.mutate({ code: existingCode, data: definition });
      }
    },
    setArchived: (code: string, isArchived: boolean) => {
      status.mutate({ code, data: { isArchived } });
    },
    isSaving: create.isPending || update.isPending,
    pendingStatusCode: status.isPending ? status.variables.code : null,
    problem: error === null ? null : toProblem(error).detail,
    reset: () => {
      create.reset();
      update.reset();
    },
  };
}
