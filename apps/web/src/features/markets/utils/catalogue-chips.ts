import type { MarketResponse } from "@/shared/lib/api/generated/market-engine";

import type { CatalogueQuery } from "./catalogue-query";
import { PRICE_NATURE_LABELS } from "./catalogue-filter-options";
import { ASSET_CLASS_LABELS, SECTOR_LABELS } from "./labels";

/** Un filtre actif, tel qu'il s'affiche en pastille, et les filtres sans lui. */
export interface ActiveFilter {
  key: string;
  label: string;
  without: CatalogueQuery;
}

/**
 * Les filtres choisis, dans l'ordre de la barre (ADR-022 D10) : chacun se retire seul, les autres
 * restent.
 */
export function activeFilters(
  query: CatalogueQuery,
  marketsByCode: Map<string, MarketResponse>,
): ActiveFilter[] {
  const filters: ActiveFilter[] = [];
  if (query.text.trim() !== "") {
    filters.push({
      key: "text",
      label: `« ${query.text.trim()} »`,
      without: { ...query, text: "" },
    });
  }
  if (query.assetClass !== null) {
    filters.push({
      key: "assetClass",
      label: ASSET_CLASS_LABELS[query.assetClass].plural,
      without: { ...query, assetClass: null },
    });
  }
  if (query.marketCode !== null) {
    filters.push({
      key: "marketCode",
      label: marketsByCode.get(query.marketCode)?.name ?? query.marketCode,
      without: { ...query, marketCode: null },
    });
  }
  if (query.sector !== null) {
    filters.push({
      key: "sector",
      label: SECTOR_LABELS[query.sector],
      without: { ...query, sector: null },
    });
  }
  if (query.currency !== null) {
    filters.push({
      key: "currency",
      label: `En ${query.currency}`,
      without: { ...query, currency: null },
    });
  }
  if (query.isTradableNow) {
    filters.push({
      key: "isTradableNow",
      label: "Ouvert maintenant",
      without: { ...query, isTradableNow: false },
    });
  }
  if (query.dayMove !== null) {
    filters.push({
      key: "dayMove",
      label: query.dayMove === "UP" ? "En hausse" : "En baisse",
      without: { ...query, dayMove: null },
    });
  }
  if (query.priceNature !== null) {
    filters.push({
      key: "priceNature",
      label: `Valeur ${PRICE_NATURE_LABELS[query.priceNature].toLowerCase()}`,
      without: { ...query, priceNature: null },
    });
  }
  return filters;
}
