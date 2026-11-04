import { usePublicPlaces } from "@/features/markets/hooks/usePublicPlaces";
import { methodHref, methodSourceName } from "@/features/sources/utils/methods";
import { formatClock, formatPlainNumber } from "@/shared/i18n/format";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { SourceLink } from "@/shared/ui/SourceLink";

import { NEXT_CHANGE_VERBS, roomStatusOf } from "../utils/room-status";

/**
 * La vitre des places : ce que la planète montre, en mots (son alternative textuelle) : les places
 * ouvertes et le prochain changement, dans l'heure du visiteur. Hauteur et largeurs réservées,
 * lien « source » collé au décompte, contenu ancré en haut : rien ne bouge quand les chiffres
 * arrivent.
 */
export function LiveRoomStatus() {
  const { places } = usePublicPlaces();
  const timezone = usePreferencesStore((state) => state.timezone);
  const status = roomStatusOf(places);
  const isKnown = status.placeCount > 0;
  return (
    <div className="flex min-h-28 flex-col gap-1 text-sm text-text-muted">
      {/* « Places ouvertes : 1 sur 30 » se lit juste quel que soit le nombre, sans accord à faire */}
      <p>
        <span className="block">Places ouvertes :</span>{" "}
        <span className="inline-block h-11 w-[2ch] text-left align-middle font-display text-[2.75rem] leading-[2.75rem] font-extralight tracking-tight text-text">
          {isKnown ? formatPlainNumber(status.openCount) : "—"}
        </span>{" "}
        sur{" "}
        <span className="inline-block w-[2ch] font-numeric text-text">
          {isKnown ? formatPlainNumber(status.placeCount) : "—"}
        </span>{" "}
        <SourceLink href={methodHref("openPlaces")} sourceName={methodSourceName("openPlaces")} />
      </p>
      <p className="min-h-5">
        {status.next !== null && (
          <>
            {status.next.placeName} {NEXT_CHANGE_VERBS[status.next.becomes]} à{" "}
            <span className="font-numeric text-text">{formatClock(status.next.at, timezone)}</span>
          </>
        )}
      </p>
    </div>
  );
}
