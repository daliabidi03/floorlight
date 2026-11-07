import type { RegisteredPlaceResponse } from "@/shared/lib/api/generated/market-engine";

export interface PlaceFilters {
  text: string;
  isOpenNow: boolean;
  isWfeMember: boolean;
}

const COUNTRY_NAMES = new Intl.DisplayNames("fr", { type: "region" });

/** Le nom français d'un pays, depuis son code ISO 3166. */
export function countryName(code: string): string {
  return COUNTRY_NAMES.of(code) ?? code;
}

function plain(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

/** Une place répond à une recherche par nom, ville, pays, code MIC ou indice principal. */
export function matchesPlace(place: RegisteredPlaceResponse, text: string): boolean {
  const wanted = plain(text.trim());
  if (wanted === "") {
    return true;
  }
  return [place.name, place.city, countryName(place.countryCode), place.mic, place.indexName ?? ""]
    .map(plain)
    .some((value) => value.includes(wanted));
}

export function filterPlaces(
  places: RegisteredPlaceResponse[],
  filters: PlaceFilters,
): RegisteredPlaceResponse[] {
  return places.filter(
    (place) =>
      matchesPlace(place, filters.text) &&
      (!filters.isOpenNow || place.sessionState === "OPEN") &&
      (!filters.isWfeMember || place.isWfeMember),
  );
}

/** Ce que Floorlight sait des composants de l'indice principal, en une phrase (EXT-25). */
export function componentsText(place: RegisteredPlaceResponse): string {
  if (place.components === "IMPORTED") {
    return `${String(place.componentCount)} composants au catalogue, importés d'une liste publique.`;
  }
  if (place.components === "NO_FREE_LIST") {
    return "Composants non importés : aucune liste officielle gratuite n'est disponible pour cet indice.";
  }
  return "Floorlight ne retient pas d'indice principal pour cette place.";
}

/** Ce que dit la cotation de l'indice : son instrument, ou pourquoi il n'y en a pas. */
export function indexQuoteText(place: RegisteredPlaceResponse): string | null {
  if (place.indexName === null || place.indexSymbol !== null) {
    return null;
  }
  return "Indice nommé seulement : aucune source gratuite et autorisée ne donne son cours.";
}
