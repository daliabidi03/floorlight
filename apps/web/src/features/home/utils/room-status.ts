import { formatClock } from "@/shared/i18n/format";
import type { PublicPlaceResponse, SessionState } from "@/shared/lib/api/generated/market-engine";

export interface RoomStatus {
  openCount: number;
  placeCount: number;
  /** Le prochain changement d'état d'une place, à partir de maintenant ; aucun sans place. */
  next: { placeName: string; becomes: SessionState; at: string } | null;
}

/**
 * L'état de la salle, en ce moment (passe de design 3) : les places ouvertes et le prochain
 * changement d'état, lus sur les horaires publiés de chaque place (méthode « Places ouvertes »).
 */
export function roomStatusOf(places: PublicPlaceResponse[]): RoomStatus {
  const next = places.reduce<PublicPlaceResponse | null>(
    (soonest, place) =>
      soonest === null || place.nextChangeAt < soonest.nextChangeAt ? place : soonest,
    null,
  );
  return {
    openCount: places.filter((place) => place.sessionState === "OPEN").length,
    placeCount: places.length,
    next:
      next === null
        ? null
        : {
            placeName: next.city ?? next.name,
            becomes: next.nextSessionState,
            at: next.nextChangeAt,
          },
  };
}

/** « Tokyo ouvre », « Paris ferme », « New York entre en pré-ouverture ». */
export const NEXT_CHANGE_VERBS: Record<SessionState, string> = {
  OPEN: "ouvre",
  CLOSED: "ferme",
  PRE_OPEN: "entre en pré-ouverture",
};

const STATE_WORDS: Record<SessionState, string> = {
  OPEN: "Ouverte",
  CLOSED: "Fermée",
  PRE_OPEN: "En pré-ouverture",
};

/** L'état d'une place en mots : « Ouverte · ferme à 16:30 ». */
export function placeStateText(place: PublicPlaceResponse, timezone: string): string {
  const verb = NEXT_CHANGE_VERBS[place.nextSessionState];
  return `${STATE_WORDS[place.sessionState]} · ${verb} à ${formatClock(place.nextChangeAt, timezone)}`;
}

/**
 * Les prochains changements de séance, les plus proches d'abord : une seule place par instant
 * (l'Europe ferme d'un bloc à 17:30) et par ville, pour montrer le tour du monde.
 */
export function nextChangesOf(places: PublicPlaceResponse[], count: number): PublicPlaceResponse[] {
  const seen = new Set<string>();
  return [...places]
    .sort((left, right) => left.nextChangeAt.localeCompare(right.nextChangeAt))
    .filter((place) => {
      const name = place.city ?? place.name;
      const isNew = !seen.has(name) && !seen.has(place.nextChangeAt);
      seen.add(name);
      seen.add(place.nextChangeAt);
      return isNew;
    })
    .slice(0, count);
}
