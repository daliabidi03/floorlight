import { useStressGuide } from "@/features/stress-testing/hooks/useStressGuide";
import { useStressRun, useStressRuns } from "@/features/stress-testing/hooks/useStressTests";

import { stressReadingOf } from "../utils/analyst-dashboard";

/** Les stress tests de l'analyste, et le dernier lu avec les seuils en vigueur. */
export function useLatestStress() {
  const { runs, problem: runsProblem, retry: retryRuns } = useStressRuns();
  const latest = runs?.[0] ?? null;
  const { run, problem: runProblem, retry: retryRun } = useStressRun(latest?.id ?? null);
  const { guide, problem: guideProblem, retry: retryGuide } = useStressGuide();
  return {
    runs,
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
  };
}
