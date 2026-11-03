import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router";

import {
  getListScenarioRunsQueryKey,
  useStartScenarioRun as useStartScenarioRunMutation,
} from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";

import { scenarioRunPath } from "../utils/scenario-paths";

/** Commencer une partie, puis y aller ; un refus (scénario archivé entre-temps) est expliqué. */
export function useStartScenarioRun() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const mutation = useStartScenarioRunMutation({
    mutation: {
      onSuccess: (response) => {
        if (response.status === 201) {
          void queryClient.invalidateQueries({ queryKey: getListScenarioRunsQueryKey() });
          void navigate(scenarioRunPath(response.data.id));
        }
      },
    },
  });
  return {
    start: (scenarioCode: string) => {
      mutation.mutate({ data: { scenarioCode } });
    },
    startingCode: mutation.isPending ? mutation.variables.data.scenarioCode : null,
    problem: mutation.error === null ? null : toProblem(mutation.error).detail,
  };
}
