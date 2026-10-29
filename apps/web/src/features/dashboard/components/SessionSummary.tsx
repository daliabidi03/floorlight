import { DataModeBadge } from "@/features/markets/components/DataModeBadge";
import { useMarketFeedStatus } from "@/features/markets/hooks/useMarketFeedStatus";
import { usePublicPlaces } from "@/features/markets/hooks/usePublicPlaces";
import { formatTime } from "@/shared/i18n/format";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { useNow } from "@/shared/lib/use-now";
import { InfoBubble } from "@/shared/ui/InfoBubble";

const ONE_SECOND_MS = 1000;

/**
 * Séance en un coup d'œil (en-tête du tableau de bord, UI-02) : l'heure de l'utilisateur, combien
 * de places sont ouvertes (états calculés par le serveur) et le mode des données (CLAUDE.md §5).
 */
export function SessionSummary() {
  const now = useNow(ONE_SECOND_MS);
  const timezone = usePreferencesStore((state) => state.timezone);
  const { status } = useMarketFeedStatus();
  const { places } = usePublicPlaces();
  const open = places.filter((place) => place.sessionState === "OPEN").length;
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
        <InfoBubble code="trading-session" label="Séance" />
      </dt>
      <dd className="text-text">
        {places.length === 0
          ? "états des places en cours de lecture"
          : `${String(open)} place${open > 1 ? "s" : ""} ouverte${open > 1 ? "s" : ""} sur ${String(places.length)}`}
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
