import { usePublicPlaces } from "@/features/markets/hooks/usePublicPlaces";
import { methodHref, methodSourceName } from "@/features/sources/utils/methods";
import { formatClock, formatPlainNumber } from "@/shared/i18n/format";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { SourceLink } from "@/shared/ui/SourceLink";

import { NEXT_CHANGE_VERBS, roomStatusOf } from "../utils/room-status";

/**
 * Sous la planète : ce qu'elle montre, en mots (son alternative textuelle) : les places ouvertes
 * et le prochain changement, dans l'heure du visiteur. Largeurs réservées et lien « source » collé
 * au décompte : rien ne bouge quand les chiffres puis le prochain changement arrivent (trace de
 * performance, passe de design 3).
 */
export function LiveRoomStatus() {
  const { places } = usePublicPlaces();
  const timezone = usePreferencesStore((state) => state.timezone);
  const status = roomStatusOf(places);
  const isKnown = status.placeCount > 0;
  return (
    <p className="flex min-h-12 flex-wrap items-baseline gap-x-3 gap-y-1 text-sm text-text-muted">
      {/* « Places ouvertes : 1 sur 30 » se lit juste quel que soit le nombre, sans accord à faire */}
      <span className="text-text">
        Places ouvertes :{" "}
        <span className="inline-block min-w-[2ch] text-right font-numeric text-lg">
          {isKnown ? formatPlainNumber(status.openCount) : "—"}
        </span>{" "}
        sur{" "}
        <span className="inline-block min-w-[2ch] font-numeric">
          {isKnown ? formatPlainNumber(status.placeCount) : "—"}
        </span>{" "}
        <SourceLink href={methodHref("openPlaces")} sourceName={methodSourceName("openPlaces")} />
      </span>
      {status.next !== null && (
        <span>
          {status.next.placeName} {NEXT_CHANGE_VERBS[status.next.becomes]} à{" "}
          <span className="font-numeric text-text">{formatClock(status.next.at, timezone)}</span>
        </span>
      )}
    </p>
  );
}
