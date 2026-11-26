import { useSearchParams } from "react-router";

import { type DashboardPeriod, periodOf } from "../utils/dashboard-period";

const PERIOD_PARAMETER = "periode";

/** La période choisie, gardée dans l'adresse : un lien la transmet, le retour arrière la retrouve. */
export function useDashboardPeriod(): [DashboardPeriod, (next: DashboardPeriod) => void] {
  const [params, setParams] = useSearchParams();
  const period = periodOf(params.get(PERIOD_PARAMETER));
  const choose = (next: DashboardPeriod) => {
    setParams(
      (current) => {
        const search = new URLSearchParams(current);
        search.set(PERIOD_PARAMETER, next);
        return search;
      },
      { replace: true },
    );
  };
  return [period, choose];
}

/**
 * Vrai si l'adresse fixe elle-même la période (« ?periode= ») : le lien nomme alors la courbe, qui
 * se rend sans attendre le défilement. Sans elle, la période par défaut ne demande rien (EXT-241).
 */
export function useIsDashboardPeriodInLink(): boolean {
  const [params] = useSearchParams();
  return params.has(PERIOD_PARAMETER);
}
