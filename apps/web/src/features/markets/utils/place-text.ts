import { formatClock } from "@/shared/i18n/format";
import type { PublicPlaceResponse } from "@/shared/lib/api/generated/market-engine";

/** « ouvre à 15:30 », « pré-ouverture à 12:15 », « ferme à 22:00 » : le prochain changement d'une place, dans l'heure de l'utilisateur. */
export function nextChangeText(place: PublicPlaceResponse, userTimezone: string): string {
  const at = formatClock(place.nextChangeAt, userTimezone);
  switch (place.nextSessionState) {
    case "OPEN":
      return `ouvre à ${at}`;
    case "PRE_OPEN":
      return `pré-ouverture à ${at}`;
    case "CLOSED":
      return `ferme à ${at}`;
  }
}
