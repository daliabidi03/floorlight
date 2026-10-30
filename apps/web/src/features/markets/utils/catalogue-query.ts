import type {
  AssetClass,
  PageInstrumentsParams,
  Sector,
} from "@/shared/lib/api/generated/market-engine";

import { ASSET_CLASSES, SECTOR_LABELS } from "./labels";

/** Filtres de l'écran Marchés (ADR-016 D9), lus et écrits dans l'adresse : un lien les partage. */
export interface CatalogueQuery {
  assetClass: AssetClass | null;
  marketCode: string | null;
  sector: Sector | null;
  currency: string | null;
  text: string;
}

export const EMPTY_CATALOGUE_QUERY: CatalogueQuery = {
  assetClass: null,
  marketCode: null,
  sector: null,
  currency: null,
  text: "",
};

/** Noms des paramètres de l'adresse ; « place » est celui des liens de la planète (EXT-11). */
const PARAMETERS = {
  assetClass: "classe",
  marketCode: "place",
  sector: "secteur",
  currency: "devise",
  text: "q",
} as const;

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
    ...(query.text.trim() === "" ? {} : { query: query.text.trim() }),
  };
}

export function hasFilters(query: CatalogueQuery): boolean {
  return searchParamsOf(query).size > 0;
}
