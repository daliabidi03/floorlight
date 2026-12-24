import { DataBadge } from "@/shared/ui/DataBadge";

import { useLatestStress } from "../hooks/useLatestStress";
import { analystOverview } from "../utils/role-overview";
import { RoleHeroRow } from "./RoleHeroRow";

/** Le dernier stress test et ce qui reste à faire, avant les marchés. */
export function AnalystHero() {
  const { runs, stress, stressProblem, retryStress } = useLatestStress();
  return (
    <RoleHeroRow
      overview={analystOverview(runs, stress, new Date())}
      badge={stress == null ? undefined : <DataBadge kind="simulated" />}
      onRetry={stress === undefined && stressProblem !== null ? retryStress : undefined}
    />
  );
}
