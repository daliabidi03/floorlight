import { methodHref, methodSourceName } from "@/features/sources/utils/methods";
import { trendOf } from "@/shared/lib/trend";
import { ChangeValue } from "@/shared/ui/ChangeValue";
import { Sparkline } from "@/shared/ui/charts/Sparkline";
import { Skeleton } from "@/shared/ui/Skeleton";
import { SourceLink } from "@/shared/ui/SourceLink";

import { useMarketMovers } from "../hooks/useMarketOverview";

/** La vitre du plus fort mouvement du jour parmi les actions que le visiteur peut voir. */
export function TopMoverPane() {
  const { movers, isLoading } = useMarketMovers("ONE_DAY", { assetClass: "EQUITY" });
  const leader = movers?.gainers[0] ?? null;
  return (
    <div className="glass-pane flex min-h-28 items-center justify-between gap-3 px-5 py-3">
      {leader !== null && (
        <>
          <div className="min-w-0">
            <p className="text-sm text-text-muted">
              En tête du jour{" "}
              <SourceLink
                href={methodHref("variations")}
                sourceName={methodSourceName("variations")}
              />
            </p>
            <p className="truncate text-sm text-text">{leader.name}</p>
            {leader.changeRatio !== null && (
              <ChangeValue ratio={leader.changeRatio} className="text-lg" />
            )}
          </div>
          <Sparkline
            values={leader.points.map((point) => point.value)}
            trend={trendOf(leader.changeRatio ?? 0)}
            width={84}
            height={40}
          />
        </>
      )}
      {leader === null && isLoading && <Skeleton className="h-16 w-full" />}
      {leader === null && !isLoading && (
        <p className="text-sm text-text-muted">Aucun mouvement du jour à montrer pour le moment.</p>
      )}
    </div>
  );
}
