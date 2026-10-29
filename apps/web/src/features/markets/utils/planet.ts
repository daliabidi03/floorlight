import { formatClock } from "@/shared/i18n/format";
import type { PublicPlaceResponse, SessionState } from "@/shared/lib/api/generated/market-engine";

/**
 * Règles de présentation de « La planète des marchés » (EXT-11). Tout vient du serveur (état de
 * chaque place, prochain changement, coordonnées) ; ici, on regroupe et on choisit quoi montrer.
 */

/** Une ville de la carte et les places qui y cotent (New York : NYSE, Nasdaq, ICE…). */
export interface PlaceHub {
  city: string;
  latitude: number;
  longitude: number;
  places: PublicPlaceResponse[];
  /** L'état le plus vivant de ses places : une ville s'allume dès qu'une de ses places ouvre. */
  state: SessionState;
}

const STATE_RANK: Record<SessionState, number> = { CLOSED: 0, PRE_OPEN: 1, OPEN: 2 };
/** Flux lumineux entre villes ouvertes : quelques-uns, discrets. */
export const MAX_FLOWS = 6;

function liveliest(states: SessionState[]): SessionState {
  return states.reduce<SessionState>(
    (best, state) => (STATE_RANK[state] > STATE_RANK[best] ? state : best),
    "CLOSED",
  );
}

/** Les villes de la carte, dans l'ordre des places (celui du serveur). */
export function placeHubs(places: PublicPlaceResponse[]): PlaceHub[] {
  const hubs = new Map<string, PlaceHub>();
  for (const place of places) {
    if (place.city === null || place.latitude === null || place.longitude === null) {
      continue;
    }
    const hub = hubs.get(place.city) ?? {
      city: place.city,
      latitude: place.latitude,
      longitude: place.longitude,
      places: [],
      state: "CLOSED" as SessionState,
    };
    hub.places.push(place);
    hub.state = liveliest(hub.places.map((each) => each.sessionState));
    hubs.set(place.city, hub);
  }
  return [...hubs.values()];
}

/** Marchés de gré à gré, sans lieu unique : montrés sous la carte. */
export function overTheCounter(places: PublicPlaceResponse[]): PublicPlaceResponse[] {
  return places.filter((place) => place.city === null);
}

/** Flux lumineux : d'une ville ouverte à la suivante, d'ouest en est, {@link MAX_FLOWS} au plus. */
export function openFlows(hubs: PlaceHub[]): [PlaceHub, PlaceHub][] {
  const open = hubs
    .filter((hub) => hub.state === "OPEN")
    .sort((first, second) => first.longitude - second.longitude);
  const flows: [PlaceHub, PlaceHub][] = [];
  let previous: PlaceHub | undefined;
  for (const hub of open) {
    if (previous !== undefined && flows.length < MAX_FLOWS) {
      flows.push([previous, hub]);
    }
    previous = hub;
  }
  return flows;
}

/** La prochaine place à ouvrir (pré-ouverture ou séance), s'il y en a une de fermée. */
export function nextOpening(places: PublicPlaceResponse[]): PublicPlaceResponse | null {
  const opening = places.filter(
    (place) => place.sessionState === "CLOSED" && place.nextSessionState !== "CLOSED",
  );
  opening.sort((first, second) => Date.parse(first.nextChangeAt) - Date.parse(second.nextChangeAt));
  return opening[0] ?? null;
}

/**
 * « À retenir » : combien de places sont ouvertes, et la prochaine ouverture dans l'heure de
 * l'utilisateur.
 */
export function planetTakeaway(places: PublicPlaceResponse[], userTimezone: string): string {
  const open = places.filter((place) => place.sessionState === "OPEN").length;
  const count =
    open === 0
      ? `aucune place n'est ouverte en ce moment (${String(places.length)} suivies)`
      : `${String(open)} place${open > 1 ? "s" : ""} sur ${String(places.length)} ${open > 1 ? "sont ouvertes" : "est ouverte"} en ce moment`;
  const next = nextOpening(places);
  if (next === null) {
    return `${count}.`;
  }
  const where = next.city === null ? next.name : `${next.city} (${next.name})`;
  return `${count} ; prochaine ouverture : ${where} à ${formatClock(next.nextChangeAt, userTimezone)}, votre heure.`;
}
