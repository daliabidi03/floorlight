import { Clock } from "lucide-react";
import { useEffect, useState } from "react";

import { DataModeBadge } from "@/features/markets/components/DataModeBadge";
import { MarketsStatusMenu } from "@/features/markets/components/MarketsStatusMenu";
import { useMarketFeedStatus } from "@/features/markets/hooks/useMarketFeedStatus";
import { formatTime } from "@/shared/i18n/format";
import { usePreferencesStore } from "@/shared/lib/preferences-store";

const ONE_SECOND_MS = 1000;

/**
 * Horloge de séance (docs/02 §4) : heure dans le fuseau de l'utilisateur, état des places de
 * cotation et mode des données (Simulé, Rejeu, Réel différé), toujours visibles (CLAUDE.md §5).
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
      <Clock size={16} aria-hidden="true" className="hidden shrink-0 text-text-muted sm:block" />
      <time dateTime={now.toISOString()} className="font-numeric text-sm text-text">
        {formatTime(now, timezone)}
      </time>
      {canReadMarkets && <MarketsStatusMenu />}
      {canReadMarkets && <FeedMode />}
    </div>
  );
}

function FeedMode() {
  const { status } = useMarketFeedStatus();
  return status === null ? null : <DataModeBadge status={status} />;
}
