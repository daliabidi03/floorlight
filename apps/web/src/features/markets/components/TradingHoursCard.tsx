import type { MarketResponse } from "@/shared/lib/api/generated/market-engine";
import { formatDateTime } from "@/shared/i18n/format";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { Card } from "@/shared/ui/Card";
import { InfoBubble } from "@/shared/ui/InfoBubble";
import { TermLabel } from "@/shared/ui/TermLabel";

import {
  formatWeeklyTime,
  SESSION_STATE_GLOSSARY_CODES,
  SESSION_STATE_LABELS,
} from "../utils/labels";
import { SessionStateBadge } from "./SessionStateBadge";

/** Horaires de séance d'une place (TRD-01) : état maintenant, prochain changement, semaine type. */
export function TradingHoursCard({ market }: { market: MarketResponse }) {
  const timezone = usePreferencesStore((state) => state.timezone);
  return (
    <Card
      title="Horaires de séance"
      description={`${market.name}, heure locale de la place (${market.timezone}).`}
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
          (votre fuseau : {timezone})
        </span>
      </p>
      <p className="mt-4 text-sm text-text-muted">
        <TermLabel label="Séances de la semaine" code="trading-session" />
      </p>
      <ul aria-label="Séances de la semaine" className="mt-1 flex flex-col gap-1 text-sm">
        {market.sessions.map((session) => (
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
      {market.sessions.some((session) => session.preOpenMinutes > 0) && (
        <p className="mt-3 text-sm text-text-muted">
          <TermLabel label="Pré-ouverture" code="pre-open" /> : entre parenthèses, avant chaque
          séance.
        </p>
      )}
      <p className="mt-3 text-xs text-text-muted">Jours fériés non pris en compte (simulation).</p>
    </Card>
  );
}
