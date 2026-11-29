import { Clock } from "lucide-react";
import { Link } from "react-router";

import type { MarketResponse } from "@/shared/lib/api/generated/market-engine";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { useNow } from "@/shared/lib/use-now";
import { Card } from "@/shared/ui/Card";
import { MarketClock } from "@/shared/ui/MarketClock";
import { Skeleton } from "@/shared/ui/Skeleton";

/** L'aiguille avance chaque minute, comme au tableau de bord. */
const CLOCK_TICK_MS = 60_000;

/**
 * L'Horloge des places sur la page Marchés (EXT-243, partie C) : la même que le Command Center, lue
 * dans les places que la page a déjà chargées (aucune requête de plus).
 */
export function MarketsClockCard({
  markets,
  isLoading,
}: {
  markets: readonly MarketResponse[];
  isLoading: boolean;
}) {
  const now = useNow(CLOCK_TICK_MS);
  const timeZone = usePreferencesStore((state) => state.timezone);
  return (
    <Card
      title="Horloge des places"
      icon={<Clock size={18} />}
      actions={
        <Link
          to="/markets/places"
          className="text-sm font-medium text-accent-text underline-offset-4 hover:underline"
        >
          Toutes les places du monde
        </Link>
      }
    >
      {isLoading && markets.length === 0 ? (
        <Skeleton className="h-40 w-full" />
      ) : (
        <MarketClock markets={[...markets]} now={now} timeZone={timeZone} />
      )}
    </Card>
  );
}
