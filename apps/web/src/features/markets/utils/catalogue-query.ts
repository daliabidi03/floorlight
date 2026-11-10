import type {
  AssetClass,
  DayMove,
  PageInstrumentsParams,
  PriceNature,
  Sector,
  SortColumn,
  SortDirection,
} from "@/shared/lib/api/generated/market-engine";

import { ASSET_CLASSES, SECTOR_LABELS } from "./labels";

/**
 * Filtres de l'écran Marchés (ADR-016 D9, ADR-022 D10), lus et écrits dans l'adresse : un lien
 * les partage.
 */
export interface CatalogueSort {
  column: SortColumn;
  direction: SortDirection;
}

export interface CatalogueQuery {
  assetClass: AssetClass | null;
  marketCode: string | null;
  sector: Sector | null;
  currency: string | null;
  isTradableNow: boolean;
  dayMove: DayMove | null;
  /** Nature de la valeur affichée : officielle, différée, calculée ou simulée (EXT-60). */
  priceNature: PriceNature | null;
  text: string;
  sort: CatalogueSort | null;
}

export const EMPTY_CATALOGUE_QUERY: CatalogueQuery = {
  assetClass: null,
  marketCode: null,
  sector: null,
  currency: null,
  isTradableNow: false,
  dayMove: null,
  priceNature: null,
  text: "",
  sort: null,
};

/** Noms des paramètres de l'adresse ; « place » est celui des liens de la planète (EXT-11). */
const PARAMETERS = {
  assetClass: "classe",
  marketCode: "place",
  sector: "secteur",
  currency: "devise",
  isTradableNow: "ouvert",
  dayMove: "variation",
  priceNature: "nature",
  text: "q",
  sortColumn: "tri",
  sortDirection: "ordre",
} as const;

/** « ?tri=cours&ordre=desc » : l'adresse parle français, l'API anglais (EXT-22). */
const SORT_WORDS: Record<SortColumn, string> = {
  NAME: "nom",
  LAST_PRICE: "cours",
  DAY_CHANGE: "variation",
  MARKET: "place",
  SECTOR: "secteur",
  CURRENCY: "devise",
};
const DESCENDING_WORD = "desc";
/** Un chiffre se lit d'abord du plus grand au plus petit ; un texte, de A à Z. */
const NUMERIC_COLUMNS: SortColumn[] = ["LAST_PRICE", "DAY_CHANGE"];

/** « ?variation=hausse » : l'adresse parle français, l'API anglais. */
const DAY_MOVE_WORDS: Record<DayMove, string> = { UP: "hausse", DOWN: "baisse" };

function dayMoveOf(word: string | null): DayMove | null {
  if (word === DAY_MOVE_WORDS.UP) {
    return "UP";
  }
  return word === DAY_MOVE_WORDS.DOWN ? "DOWN" : null;
}

/** « ?nature=differee » : l'adresse parle français, l'API anglais (EXT-60). */
const PRICE_NATURE_WORDS: Record<PriceNature, string> = {
  OFFICIAL: "officielle",
  DELAYED: "differee",
  COMPUTED: "calculee",
  SIMULATED: "simulee",
};

function priceNatureOf(word: string | null): PriceNature | null {
  const natures = Object.keys(PRICE_NATURE_WORDS) as PriceNature[];
  return natures.find((nature) => PRICE_NATURE_WORDS[nature] === word) ?? null;
}

function sortOf(search: URLSearchParams): CatalogueSort | null {
  const word = search.get(PARAMETERS.sortColumn);
  const column = (Object.keys(SORT_WORDS) as SortColumn[]).find(
    (candidate) => SORT_WORDS[candidate] === word,
  );
  if (column === undefined) {
    return null;
  }
  const isDescending = search.get(PARAMETERS.sortDirection) === DESCENDING_WORD;
  return { column, direction: isDescending ? "DESC" : "ASC" };
}

/** Le tri après un clic sur une colonne : un sens, l'autre, puis l'ordre du catalogue. */
export function nextSort(current: CatalogueSort | null, column: SortColumn): CatalogueSort | null {
  const first: SortDirection = NUMERIC_COLUMNS.includes(column) ? "DESC" : "ASC";
  if (current?.column !== column) {
    return { column, direction: first };
  }
  return current.direction === first
    ? { column, direction: first === "ASC" ? "DESC" : "ASC" }
    : null;
}

/** Le sens du tri d'une colonne, tel qu'un lecteur d'écran doit le lire. */
export function ariaSortOf(
  sort: CatalogueSort | null,
  column: SortColumn,
): "ascending" | "descending" | "none" {
  if (sort?.column !== column) {
    return "none";
  }
  return sort.direction === "ASC" ? "ascending" : "descending";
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
    priceNature: priceNatureOf(search.get(PARAMETERS.priceNature)),
    text: (search.get(PARAMETERS.text) ?? "").slice(0, 50),
    sort: sortOf(search),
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
  if (query.priceNature !== null) {
    search.set(PARAMETERS.priceNature, PRICE_NATURE_WORDS[query.priceNature]);
  }
  if (query.text.trim() !== "") {
    search.set(PARAMETERS.text, query.text);
  }
  if (query.sort !== null) {
    search.set(PARAMETERS.sortColumn, SORT_WORDS[query.sort.column]);
    if (query.sort.direction === "DESC") {
      search.set(PARAMETERS.sortDirection, DESCENDING_WORD);
    }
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
    ...(query.priceNature === null ? {} : { priceNature: query.priceNature }),
    ...(query.text.trim() === "" ? {} : { query: query.text.trim() }),
    ...(query.sort === null ? {} : { sort: query.sort.column, order: query.sort.direction }),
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
    query.priceNature !== null,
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
    priceNature: null,
  };
}
