import { useSupervisoryComparison } from "@/features/stress-testing/hooks/useInternationalBanks";
import { useStressGuide } from "@/features/stress-testing/hooks/useStressGuide";
import {
  useStressRun,
  useStressRuns,
  useStressScenarios,
} from "@/features/stress-testing/hooks/useStressTests";

import { stressReadingOf } from "../utils/analyst-dashboard";

/** Les scénarios publiés pour tous par l'administration (ADR-095 D1). */
const PUBLISHED_KIND = "SHARED";

/**
 * Les lectures du tableau de bord de l'analyste (EXT-127, EXT-204) : ses stress tests, le dernier
 * lu avec les seuils en vigueur, les scénarios publiés, et la comparaison de notre chaîne à l'EBA.
 * Les siens seulement : risk-lab les filtre par titulaire. Le dernier calcul actuariel est sur sa
 * page, l'Actuariat, et dans Mes analyses.
 */
export function useAnalystDashboard() {
  const { runs, problem: runsProblem, retry: retryRuns } = useStressRuns();
  const latest = runs?.[0] ?? null;
  const { run, problem: runProblem, retry: retryRun } = useStressRun(latest?.id ?? null);
  const { guide, problem: guideProblem, retry: retryGuide } = useStressGuide();
  const { scenarios } = useStressScenarios();
  const { comparison } = useSupervisoryComparison();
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
    publishedScenarios:
      scenarios === null ? null : scenarios.filter((item) => item.kind === PUBLISHED_KIND).length,
    comparison,
  };
}
