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
