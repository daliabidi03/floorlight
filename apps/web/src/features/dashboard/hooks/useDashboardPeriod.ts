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
