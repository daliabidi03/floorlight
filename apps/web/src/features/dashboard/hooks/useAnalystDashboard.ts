import { useSupervisoryComparison } from "@/features/stress-testing/hooks/useInternationalBanks";
import { useStressScenarios } from "@/features/stress-testing/hooks/useStressTests";

import { useLatestStress } from "./useLatestStress";

/** Les scénarios publiés pour tous par l'administration (ADR-095 D1). */
const PUBLISHED_KIND = "SHARED";

/**
 * Les lectures du tableau de bord de l'analyste (EXT-127, EXT-204) : ses stress tests, le dernier
 * lu avec les seuils en vigueur, les scénarios publiés, et la comparaison de notre chaîne à l'EBA.
 * Les siens seulement : risk-lab les filtre par titulaire. Le dernier calcul actuariel est sur sa
 * page, l'Actuariat, et dans Mes analyses.
 */
export function useAnalystDashboard() {
  const latest = useLatestStress();
  const { scenarios } = useStressScenarios();
  const { comparison } = useSupervisoryComparison();
  return {
    ...latest,
    publishedScenarios:
      scenarios === null ? null : scenarios.filter((item) => item.kind === PUBLISHED_KIND).length,
    comparison,
  };
}
