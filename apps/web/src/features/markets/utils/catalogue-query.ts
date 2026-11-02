import type {
  AssetClass,
  DayMove,
  PageInstrumentsParams,
  Sector,
} from "@/shared/lib/api/generated/market-engine";

import { ASSET_CLASSES, SECTOR_LABELS } from "./labels";

/**
 * Filtres de l'écran Marchés (ADR-016 D9, ADR-022 D10), lus et écrits dans l'adresse : un lien
 * les partage.
 */
export interface CatalogueQuery {
  assetClass: AssetClass | null;
  marketCode: string | null;
  sector: Sector | null;
  currency: string | null;
  isTradableNow: boolean;
  dayMove: DayMove | null;
  text: string;
}

export const EMPTY_CATALOGUE_QUERY: CatalogueQuery = {
  assetClass: null,
  marketCode: null,
  sector: null,
  currency: null,
  isTradableNow: false,
  dayMove: null,
  text: "",
};

/** Noms des paramètres de l'adresse ; « place » est celui des liens de la planète (EXT-11). */
const PARAMETERS = {
  assetClass: "classe",
  marketCode: "place",
  sector: "secteur",
  currency: "devise",
  isTradableNow: "ouvert",
  dayMove: "variation",
  text: "q",
} as const;

/** « ?variation=hausse » : l'adresse parle français, l'API anglais. */
const DAY_MOVE_WORDS: Record<DayMove, string> = { UP: "hausse", DOWN: "baisse" };

function dayMoveOf(word: string | null): DayMove | null {
  if (word === DAY_MOVE_WORDS.UP) {
    return "UP";
  }
  return word === DAY_MOVE_WORDS.DOWN ? "DOWN" : null;
}

const MARKET_CODE = /^[A-Z][A-Z_]{1,29}$/;
const CURRENCY = /^[A-Z]{3}$/;

export function isAssetClass(value: string): value is AssetClass {
  return (ASSET_CLASSES as string[]).includes(value);
}

export function isSector(value: string): value is Sector {
  return value in SECTOR_LABELS;
}

/** Filtres lus dans l'adresse ; une valeur mal formée est ignorée, jamais envoyée au serveur. */
export function catalogueQueryOf(search: URLSearchParams): CatalogueQuery {
  const assetClass = search.get(PARAMETERS.assetClass) ?? "";
  const marketCode = search.get(PARAMETERS.marketCode) ?? "";
  const sector = search.get(PARAMETERS.sector) ?? "";
  const currency = search.get(PARAMETERS.currency) ?? "";
  return {
    assetClass: isAssetClass(assetClass) ? assetClass : null,
    marketCode: MARKET_CODE.test(marketCode) ? marketCode : null,
    sector: isSector(sector) ? sector : null,
    currency: CURRENCY.test(currency) ? currency : null,
    isTradableNow: search.get(PARAMETERS.isTradableNow) === "1",
    dayMove: dayMoveOf(search.get(PARAMETERS.dayMove)),
    text: (search.get(PARAMETERS.text) ?? "").slice(0, 50),
  };
}

/** L'adresse des filtres : seuls les filtres choisis y figurent. */
export function searchParamsOf(query: CatalogueQuery): URLSearchParams {
  const search = new URLSearchParams();
  if (query.assetClass !== null) {
    search.set(PARAMETERS.assetClass, query.assetClass);
  }
  if (query.marketCode !== null) {
    search.set(PARAMETERS.marketCode, query.marketCode);
  }
  if (query.sector !== null) {
    search.set(PARAMETERS.sector, query.sector);
  }
  if (query.currency !== null) {
    search.set(PARAMETERS.currency, query.currency);
  }
  if (query.isTradableNow) {
    search.set(PARAMETERS.isTradableNow, "1");
  }
  if (query.dayMove !== null) {
    search.set(PARAMETERS.dayMove, DAY_MOVE_WORDS[query.dayMove]);
  }
  if (query.text.trim() !== "") {
    search.set(PARAMETERS.text, query.text);
  }
  return search;
}

/** Paramètres de `GET /api/v1/market/instruments/page` pour ces filtres. */
export function pageParamsOf(query: CatalogueQuery): PageInstrumentsParams {
  return {
    ...(query.assetClass === null ? {} : { assetClass: query.assetClass }),
    ...(query.marketCode === null ? {} : { marketCode: query.marketCode }),
    ...(query.sector === null ? {} : { sector: query.sector }),
    ...(query.currency === null ? {} : { currency: query.currency }),
    ...(query.isTradableNow ? { isTradableNow: true } : {}),
    ...(query.dayMove === null ? {} : { dayMove: query.dayMove }),
    ...(query.text.trim() === "" ? {} : { query: query.text.trim() }),
  };
}

export function hasFilters(query: CatalogueQuery): boolean {
  return searchParamsOf(query).size > 0;
}

/** Les filtres de la fenêtre : la recherche et la classe d'actifs restent dans la barre. */
export function advancedFilterCount(query: CatalogueQuery): number {
  return [
    query.marketCode !== null,
    query.sector !== null,
    query.currency !== null,
    query.isTradableNow,
    query.dayMove !== null,
  ].filter(Boolean).length;
}

export function withoutAdvancedFilters(query: CatalogueQuery): CatalogueQuery {
  return {
    ...query,
    marketCode: null,
    sector: null,
    currency: null,
    isTradableNow: false,
    dayMove: null,
  };
}
