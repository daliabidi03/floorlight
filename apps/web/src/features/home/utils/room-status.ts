import type { PublicPlaceResponse, SessionState } from "@/shared/lib/api/generated/market-engine";

const OPEN_COUNT_LABEL = "instruments cotés en ce moment";
const CLOSED_COUNT_LABEL = "instruments suivis, toutes les places sont fermées";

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

/** Le grand chiffre du premier écran : ce qui est coté, ou ce qui est suivi quand tout est fermé. */
export interface HeroCount {
  count: number | null;
  label: string;
  isRoomClosed: boolean;
}

/** Toutes les places fermées, un grand zéro passerait pour une panne : le catalogue prend sa place. */
export function heroCountOf(places: PublicPlaceResponse[], catalogue: number | null): HeroCount {
  const open = openInstrumentsOf(places);
  if (places.length === 0) {
    return { count: null, label: OPEN_COUNT_LABEL, isRoomClosed: false };
  }
  return open > 0
    ? { count: open, label: OPEN_COUNT_LABEL, isRoomClosed: false }
    : { count: catalogue, label: CLOSED_COUNT_LABEL, isRoomClosed: true };
}

/** Les instruments cotés en ce moment : ceux des places ouvertes, d'après leurs horaires publiés. */
export function openInstrumentsOf(places: PublicPlaceResponse[]): number {
  return places
    .filter((place) => place.sessionState === "OPEN")
    .flatMap((place) => place.instruments)
    .reduce((sum, item) => sum + item.instruments, 0);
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
