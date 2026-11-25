import type { MarketResponse } from "@/shared/lib/api/generated/market-engine";
import {
  formatClock,
  formatDate,
  formatDateTime,
  formatDayWithWeekday,
  formatTimeZoneName,
} from "@/shared/i18n/format";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { Card } from "@/shared/ui/Card";
import { InfoBubble } from "@/shared/ui/InfoBubble";
import { TermLabel } from "@/shared/ui/TermLabel";

import {
  formatWeeklyTime,
  SESSION_STATE_GLOSSARY_CODES,
  SESSION_STATE_LABELS,
} from "../utils/labels";
import { hasLunchBreak, sortedSessions } from "../utils/trading-hours";
import { SessionStateBadge } from "./SessionStateBadge";

/**
 * Horaires de séance d'une place (TRD-01) : état maintenant, prochain changement, semaine type,
 * jours fériés et séances écourtées à venir, avec la source du calendrier.
 */
export function TradingHoursCard({ market }: { market: MarketResponse }) {
  const timezone = usePreferencesStore((state) => state.timezone);
  const sessions = sortedSessions(market.sessions);
  return (
    <Card
      title="Horaires de séance"
      description={`${market.name}, heure locale de la place (${formatTimeZoneName(market.timezone)}).`}
    >
      <p className="flex flex-wrap items-center gap-2 text-sm">
        <SessionStateBadge state={market.sessionState} />
        <InfoBubble
          code={SESSION_STATE_GLOSSARY_CODES[market.sessionState]}
          label={SESSION_STATE_LABELS[market.sessionState]}
        />
        <span className="text-text-muted">
          {SESSION_STATE_LABELS[market.nextSessionState]} le{" "}
          <time dateTime={market.nextChangeAt} className="font-numeric text-text">
            {formatDateTime(market.nextChangeAt, timezone)}
          </time>{" "}
          (votre fuseau : {formatTimeZoneName(timezone)})
        </span>
      </p>
      <p className="mt-4 text-sm text-text-muted">
        <TermLabel label="Séances de la semaine" code="trading-session" />
      </p>
      <ul aria-label="Séances de la semaine" className="mt-1 flex flex-col gap-1 text-sm">
        {sessions.map((session) => (
          <li key={session.opens} className="font-numeric text-text">
            {formatWeeklyTime(session.opens)} → {formatWeeklyTime(session.closes)}
            {session.preOpenMinutes > 0 && (
              <span className="font-sans text-text-muted">
                {" "}
                (pré-ouverture {String(session.preOpenMinutes)} min avant)
              </span>
            )}
          </li>
        ))}
      </ul>
      {sessions.some((session) => session.preOpenMinutes > 0) && (
        <p className="mt-3 text-sm text-text-muted">
          <TermLabel label="Pré-ouverture" code="pre-open" /> : entre parenthèses, avant chaque
          séance.
        </p>
      )}
      {hasLunchBreak(market.sessions) && (
        <p className="mt-3 text-sm text-text-muted">
          <TermLabel label="Pause de midi" code="lunch-break" /> : deux séances par jour, le marché
          ferme entre les deux.
        </p>
      )}
      {market.scheduleNote !== null && (
        <p className="mt-3 text-sm text-text-muted">{market.scheduleNote}</p>
      )}
      <CalendarDays market={market} timezone={timezone} />
    </Card>
  );
}

/** Jours fériés et séances écourtées des 60 prochains jours, et d'où vient le calendrier. */
function CalendarDays({ market, timezone }: { market: MarketResponse; timezone: string }) {
  if (market.calendarSource === null) {
    return (
      <p className="mt-4 text-sm text-text-muted">
        Cette place n'a pas de calendrier de jours fériés : elle ne ferme que le week-end.
      </p>
    );
  }
  return (
    <div className="mt-4 text-sm">
      <p className="text-text-muted">
        <TermLabel label="Jours fériés" code="market-holiday" /> et{" "}
        <TermLabel label="séances écourtées" code="early-close" /> des 60 prochains jours
      </p>
      {market.upcomingCalendarDays.length === 0 ? (
        <p className="mt-1 text-text">Aucun : la place suit ses horaires habituels.</p>
      ) : (
        <ul aria-label="Jours fériés et séances écourtées" className="mt-1 flex flex-col gap-1">
          {market.upcomingCalendarDays.map((day) => (
            <li key={day.day} className="text-text">
              <span className="font-numeric">{formatDayWithWeekday(day.day)}</span> :{" "}
              {day.closesAt === null
                ? "fermé toute la journée"
                : `clôture à ${formatClock(day.closesAt, market.timezone)} heure de la place (${formatClock(day.closesAt, timezone)} chez vous)`}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-xs text-text-muted">
        Source : {market.calendarSource}
        {market.calendarUntil !== null &&
          ` ; calendrier connu jusqu'au ${formatDate(market.calendarUntil)}`}
        .
      </p>
    </div>
  );
}
