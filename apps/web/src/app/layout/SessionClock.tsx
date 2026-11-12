import { Clock } from "lucide-react";
import { useEffect, useState } from "react";

import { DataModeBadge } from "@/features/markets/components/DataModeBadge";
import { MarketsStatusMenu } from "@/features/markets/components/MarketsStatusMenu";
import { useMarketFeedStatus } from "@/features/markets/hooks/useMarketFeedStatus";
import { formatReplaySpeed, replayMoment } from "@/features/markets/utils/replay-clock";
import { formatClock, formatDateTimeSeconds, formatTime } from "@/shared/i18n/format";
import { usePreferencesStore } from "@/shared/lib/preferences-store";

const ONE_SECOND_MS = 1000;

/**
 * Horloge de séance (docs/02 §4) : heure dans le fuseau de l'utilisateur, état des places de
 * cotation et mode des données (Simulé, Rejeu, Réel différé), toujours visibles (CLAUDE.md §5).
 * En mode Rejeu historique, elle donne la date et l'heure du passé rejoué, et sa vitesse.
 */
export function SessionClock({ canReadMarkets }: { canReadMarkets: boolean }) {
  const [now, setNow] = useState(() => new Date());
  const timezone = usePreferencesStore((state) => state.timezone);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, ONE_SECOND_MS);
    return () => {
      window.clearInterval(timer);
    };
  }, []);

  return (
    <div role="group" aria-label="Horloge de séance" className="flex min-w-0 items-center gap-2">
      {canReadMarkets ? (
        <MarketClock now={now} timezone={timezone} />
      ) : (
        <span className="topbar-chip">
          <Clock size={14} aria-hidden="true" className="text-text-muted" />
          <time dateTime={now.toISOString()} className="font-numeric text-text">
            {formatTime(now, timezone)}
          </time>
        </span>
      )}
    </div>
  );
}

function MarketClock({ now, timezone }: { now: Date; timezone: string }) {
  const { status } = useMarketFeedStatus();
  const replayed = status === null ? null : replayMoment(status, now);
  return (
    <>
      {/* La puce de la séance : l'heure, puis les places ouvertes (menu) */}
      <span className="topbar-chip min-w-0 pr-1">
        <Clock size={14} aria-hidden="true" className="shrink-0 text-text-muted max-sm:hidden" />
        {replayed === null ? (
          <time dateTime={now.toISOString()} className="font-numeric text-sm text-text">
            {/* Sur un téléphone, l'heure sans les secondes : la barre tient dès 320 px */}
            <span className="max-sm:hidden">{formatTime(now, timezone)}</span>
            <span className="sm:hidden">{formatClock(now, timezone)}</span>
          </time>
        ) : (
          <span className="flex min-w-0 items-center gap-1 text-sm">
            <time
              dateTime={replayed.toISOString()}
              aria-label={`Heure rejouée : ${formatDateTimeSeconds(replayed, timezone)}`}
              className="truncate font-numeric text-text"
            >
              {formatDateTimeSeconds(replayed, timezone)}
            </time>
            <span className="font-numeric text-text-muted" title="Vitesse du rejeu">
              {formatReplaySpeed(status?.replay?.speed ?? 1)}
            </span>
          </span>
        )}
        <MarketsStatusMenu />
      </span>
      {/* Sous 420 px, le mode en icône : la cloche des notifications (EXT-53) prend sa place */}
      {status !== null && (
        <span className="topbar-badge">
          <DataModeBadge status={status} labelClassName="max-[419px]:sr-only" />
        </span>
      )}
    </>
  );
}
