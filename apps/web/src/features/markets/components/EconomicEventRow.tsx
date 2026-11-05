import type { EconomicEventResponse } from "@/shared/lib/api/generated/market-engine";
import { formatDate, formatDateTime } from "@/shared/i18n/format";
import type { Provenance } from "@/shared/lib/provenance";
import { useNow } from "@/shared/lib/use-now";
import { SourceHint } from "@/shared/ui/SourceHint";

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
  provenance,
  isCompact = false,
}: {
  event: EconomicEventResponse;
  sourceUrl: string | null;
  timezone: string;
  /** Sur la page d'accueil, la date montre sa fiche de source (ADR-033 D4). */
  provenance?: Provenance;
  /** Une ligne suffit : le titre d'origine et la source sont dans la fiche. */
  isCompact?: boolean;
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
        {!isCompact && (
          <p className="text-xs font-medium text-text-muted">
            {ZONE_LABELS[event.zone]} · {categoryLabel(event.category)}
          </p>
        )}
        <p className="font-medium text-text">{eventLabel(event)}</p>
        <p className={isCompact ? "sr-only" : "text-xs text-text-muted"}>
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
        {provenance === undefined ? (
          <span className="text-sm text-text">{when}</span>
        ) : (
          <SourceHint provenance={provenance} label={`${eventLabel(event)} : ${when}`}>
            <span className="text-sm text-text">{when}</span>
          </SourceHint>
        )}
        {/* Le compte à rebours en texte secondaire : l'ambre reste réservé aux actions */}
        <span aria-hidden="true" className="font-numeric text-sm text-text-muted">
          {countdown}
        </span>
      </div>
    </li>
  );
}
