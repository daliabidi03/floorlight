import { Link } from "react-router";

import { SessionStateBadge } from "@/features/markets/components/SessionStateBadge";
import { usePublicPlaces } from "@/features/markets/hooks/usePublicPlaces";
import { formatClock } from "@/shared/i18n/format";
import { useNow } from "@/shared/lib/use-now";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";

const ONE_MINUTE_MS = 60_000;
/** Les places ouvertes d'abord, puis celles qui ouvrent bientôt, puis les fermées. */
const STATE_ORDER = { OPEN: 0, PRE_OPEN: 1, CLOSED: 2 } as const;

/** Chaque place de cotation, son heure locale et son état maintenant (calculé par le serveur). */
export function PlacesNow() {
  const { places, isLoading, error, retry } = usePublicPlaces();
  const now = useNow(ONE_MINUTE_MS);
  if (isLoading) {
    return <Skeleton className="h-64 w-full" />;
  }
  if (error !== null) {
    return <ErrorState message="Les places de cotation n'ont pas pu être lues." onRetry={retry} />;
  }
  const sorted = [...places].sort(
    (first, second) =>
      STATE_ORDER[first.sessionState] - STATE_ORDER[second.sessionState] ||
      first.name.localeCompare(second.name, "fr"),
  );
  return (
    <div className="flex flex-col gap-2">
      <ul
        aria-label="Places de cotation maintenant"
        className="flex flex-col divide-y divide-border"
      >
        {sorted.map((place) => (
          <li key={place.code} className="flex items-center justify-between gap-3 py-2 text-sm">
            <span className="min-w-0">
              <span className="block truncate text-text">{place.name}</span>
              <span className="font-numeric text-sm text-text-muted">
                {place.city ?? "gré à gré"} · {formatClock(now, place.timezone)}
              </span>
            </span>
            <SessionStateBadge state={place.sessionState} />
          </li>
        ))}
      </ul>
      <Link
        to="/markets/places"
        className="w-fit text-sm font-medium text-accent-text underline-offset-4 hover:underline"
      >
        Toutes les places du monde
      </Link>
    </div>
  );
}
