import { DataModeBadge } from "@/features/markets/components/DataModeBadge";
import { useMarketFeedStatus } from "@/features/markets/hooks/useMarketFeedStatus";
import { useSessionSummary } from "@/features/markets/hooks/useSessionSummary";
import { formatTime } from "@/shared/i18n/format";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { useNow } from "@/shared/lib/use-now";
import { InfoBubble } from "@/shared/ui/InfoBubble";

import { sessionLines } from "../utils/dashboard-text";

const ONE_SECOND_MS = 1000;

/**
 * Séance en un coup d'œil (en-tête du tableau de bord, UI-02) : l'heure de l'utilisateur, les
 * bourses ouvertes et les instruments négociables maintenant (comptés par le moteur, étape C), et
 * le mode des données (CLAUDE.md §5).
 */
export function SessionSummary() {
  const now = useNow(ONE_SECOND_MS);
  const timezone = usePreferencesStore((state) => state.timezone);
  const { status } = useMarketFeedStatus();
  const { summary } = useSessionSummary();
  return (
    <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2 text-sm">
      <dt className="text-text-muted">Heure</dt>
      <dd>
        <time dateTime={now.toISOString()} className="font-numeric text-text">
          {formatTime(now, timezone)}
        </time>
      </dd>
      <dt className="flex items-center gap-1 text-text-muted">
        Séance
        <InfoBubble code="tradable-now" label="Bourse ouverte, instrument négociable" />
      </dt>
      <dd className="text-text">
        {summary === null
          ? "états des places en cours de lecture"
          : sessionLines(summary).map((line, index) => (
              <span key={line} className={index === 2 ? "block text-xs text-text-muted" : "block"}>
                {line}
              </span>
            ))}
      </dd>
      <dt className="flex items-center gap-1 text-text-muted">
        Données
        <InfoBubble code="data-mode" label="Mode des données" />
      </dt>
      <dd>
        {status === null ? (
          <span className="text-text-muted">mode en cours de lecture</span>
        ) : (
          <DataModeBadge status={status} />
        )}
      </dd>
    </dl>
  );
}
