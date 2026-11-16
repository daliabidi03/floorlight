import { useStressGuide } from "@/features/stress-testing/hooks/useStressGuide";
import { useStressRun, useStressRuns } from "@/features/stress-testing/hooks/useStressTests";
import { useListActuarialStudies } from "@/shared/lib/api/generated/risk-lab";
import { toProblem } from "@/shared/lib/api/problem";

import { stressReadingOf } from "../utils/analyst-dashboard";

/**
 * Les lectures du tableau de bord de l'analyste (EXT-127) : son dernier stress test, lu avec les
 * seuils en vigueur, et son dernier calcul actuariel. Les siens seulement : risk-lab les filtre
 * par titulaire.
 */
export function useAnalystDashboard() {
  const { runs, problem: runsProblem, retry: retryRuns } = useStressRuns();
  const latest = runs?.[0] ?? null;
  const { run, problem: runProblem, retry: retryRun } = useStressRun(latest?.id ?? null);
  const { guide, problem: guideProblem, retry: retryGuide } = useStressGuide();
  const studies = useListActuarialStudies();
  return {
    /** `undefined` pendant le chargement ; `null` sans aucun stress test. */
    stress:
      runs === null
        ? undefined
        : latest === null
          ? null
          : run === null || guide === null
            ? undefined
            : { run, reading: stressReadingOf(run, guide.indicators) },
    stressProblem: runsProblem ?? runProblem ?? guideProblem,
    retryStress: () => {
      retryRuns();
      retryRun();
      retryGuide();
    },
    study:
      studies.data?.status === 200
        ? (studies.data.data[0] ?? null)
        : studies.error === null
          ? undefined
          : null,
    studyProblem: studies.error === null ? null : toProblem(studies.error),
    retryStudy: () => void studies.refetch(),
  };
}
