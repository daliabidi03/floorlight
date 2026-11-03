import type { EconomicEventResponse } from "@/shared/lib/api/generated/market-engine";
import { formatDate, formatDateTime } from "@/shared/i18n/format";
import { useNow } from "@/shared/lib/use-now";

import { categoryLabel, eventLabel, formatCountdown, formatDayCountdown } from "../utils/calendar";
import { ZONE_LABELS } from "../utils/macro";

/** Le compte à rebours avance à la seconde. */
const COUNTDOWN_TICK_MS = 1_000;

/**
 * Une publication du calendrier : ce qu'elle annonce, quand (heure publiée par la source, ou le
 * jour seul), le compte à rebours, et le titre d'origine avec son lien. Le compte à rebours, qui
 * change chaque seconde, est caché aux lecteurs d'écran : ils lisent la date et l'heure.
 */
export function EconomicEventRow({
  event,
  sourceUrl,
  timezone,
}: {
  event: EconomicEventResponse;
  sourceUrl: string | null;
  timezone: string;
}) {
  const now = useNow(COUNTDOWN_TICK_MS);
  const when =
    event.startsAt === null
      ? `${formatDate(event.day)}, heure non publiée`
      : formatDateTime(event.startsAt, timezone);
  const countdown =
    event.startsAt === null
      ? formatDayCountdown(event.day, now, timezone)
      : formatCountdown(new Date(event.startsAt), now);
  return (
    // En ligne seulement quand la liste a la place (requête de conteneur) : dans une carte étroite
    // de la page d'accueil, l'annonce garde toute la largeur et la date passe dessous
    <li className="flex flex-col gap-1 py-3 @lg:flex-row @lg:items-start @lg:justify-between @lg:gap-4">
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className="text-xs font-medium text-text-muted">
          {ZONE_LABELS[event.zone]} · {categoryLabel(event.category)}
        </p>
        <p className="font-medium text-text">{eventLabel(event)}</p>
        <p className="text-xs text-text-muted">
          {sourceUrl === null ? (
            <>« {event.title} »</>
          ) : (
            <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className="underline">
              « {event.title} »<span className="sr-only"> (nouvel onglet)</span>
            </a>
          )}
          {event.isTentative && " · date provisoire selon la source"}
        </p>
      </div>
      {/* Date et compte à rebours sur une ligne dans une carte étroite, l'un sous l'autre à droite
          quand la liste a la place */}
      <div className="flex shrink-0 flex-wrap items-baseline gap-x-3 @lg:flex-col @lg:items-end">
        <span className="text-sm text-text">{when}</span>
        {/* Le compte à rebours en texte secondaire : l'ambre reste réservé aux actions */}
        <span aria-hidden="true" className="font-numeric text-sm text-text-muted">
          {countdown}
        </span>
      </div>
    </li>
  );
}
