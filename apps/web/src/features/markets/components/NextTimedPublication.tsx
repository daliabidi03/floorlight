import type { EconomicEventResponse } from "@/shared/lib/api/generated/market-engine";
import { formatDateTime } from "@/shared/i18n/format";
import { useNow } from "@/shared/lib/use-now";

import { eventLabel, formatCountdown } from "../utils/calendar";
import { ZONE_LABELS } from "../utils/macro";

const COUNTDOWN_TICK_MS = 1_000;

/**
 * La prochaine publication dont la source annonce l'heure, mise en avant : son compte à rebours
 * avance à la seconde. Rien quand aucune heure n'est annoncée dans la période affichée.
 */
export function NextTimedPublication({
  events,
  timezone,
}: {
  events: EconomicEventResponse[];
  timezone: string;
}) {
  const now = useNow(COUNTDOWN_TICK_MS);
  const next = events.find(
    (event) => event.startsAt !== null && Date.parse(event.startsAt) > now.getTime(),
  );
  if (next === undefined || next.startsAt === null) {
    return null;
  }
  return (
    <section
      aria-label="Prochaine publication à l'heure annoncée"
      className="flex flex-col gap-1 rounded-card border border-accent/40 bg-surface-2 p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex flex-col gap-0.5">
        <p className="text-xs font-medium tracking-wide text-text-muted uppercase">
          Prochaine publication à l'heure annoncée · {ZONE_LABELS[next.zone]}
        </p>
        <p className="font-medium text-text">{eventLabel(next)}</p>
        <p className="text-sm text-text-muted">{formatDateTime(next.startsAt, timezone)}</p>
      </div>
      <p aria-hidden="true" className="font-numeric text-lg text-accent-text">
        {formatCountdown(new Date(next.startsAt), now)}
      </p>
    </section>
  );
}
