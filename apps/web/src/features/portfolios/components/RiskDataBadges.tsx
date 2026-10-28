import type { PortfolioRiskResponse } from "@/shared/lib/api/generated/core-api";
import { DataBadge, type DataKind } from "@/shared/ui/DataBadge";

/** Nature des cours rejoués (règle d'or 6) : historique synthétique, journées du moteur. */
const MODE_BADGES: Record<string, DataKind> = {
  SIMULATED: "simulated",
  HISTORICAL_REPLAY: "replay",
  REAL_DELAYED: "real-delayed",
};

export function RiskDataBadges({ risk }: { risk: PortfolioRiskResponse }) {
  const modeBadge = MODE_BADGES[risk.marketMode];
  return (
    <div className="flex flex-wrap gap-2">
      {risk.hasSyntheticHistory && <DataBadge kind="synthetic" />}
      {modeBadge !== undefined && <DataBadge kind={modeBadge} />}
    </div>
  );
}
