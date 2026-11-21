import type {
  AssetClass,
  FacetCountResponse,
  MarketResponse,
} from "@/shared/lib/api/generated/market-engine";

/** Les totaux du catalogue entier, tels que le serveur les joint à une page sans filtre. */
export interface CatalogueTotals {
  instrumentCount: number;
  assetClasses: readonly FacetCountResponse[];
  sectors: readonly FacetCountResponse[];
  realShare: number | null;
}

/** Les chiffres de « Vue d'ensemble des marchés » (EXT-226), lus dans les totaux et les places. */
export interface MarketsOverview {
  instrumentCount: number;
  /** Indices : suivis, jamais négociables (ADR-009). */
  indexCount: number;
  /** Nombre d'instruments de chaque classe d'actifs (EXT-231), comptés par le serveur. */
  countsByClass: Record<AssetClass, number>;
  equityCount: number;
  /** Secteurs représentés : seules les actions ont un secteur (GICS). */
  sectorCount: number;
  openPlaceCount: number;
  placeCount: number;
  /** La place qui ouvre (ou entre en pré-ouverture) la première ; null si aucune. */
  nextSession: { name: string; at: string } | null;
}

function countOf(facets: readonly FacetCountResponse[], value: string): number {
  return facets.find((facet) => facet.value === value)?.count ?? 0;
}

/**
 * Les chiffres de la vue d'ensemble (EXT-226) : rien n'est estimé, chacun se refait à la main sur
 * les totaux du serveur et la liste des places. Une place « en séance » est `OPEN`, pas en
 * pré-ouverture.
 */
export function marketsOverviewOf(
  totals: CatalogueTotals,
  markets: readonly MarketResponse[],
): MarketsOverview {
  const upcoming = markets
    .filter((market) => market.sessionState !== "OPEN" && market.nextSessionState !== "CLOSED")
    .toSorted((left, right) => left.nextChangeAt.localeCompare(right.nextChangeAt));
  const first = upcoming[0];
  return {
    instrumentCount: totals.instrumentCount,
    indexCount: countOf(totals.assetClasses, "INDEX"),
    countsByClass: {
      EQUITY: countOf(totals.assetClasses, "EQUITY"),
      BOND: countOf(totals.assetClasses, "BOND"),
      COMMODITY: countOf(totals.assetClasses, "COMMODITY"),
      FOREX: countOf(totals.assetClasses, "FOREX"),
      INDEX: countOf(totals.assetClasses, "INDEX"),
    },
    equityCount: countOf(totals.assetClasses, "EQUITY"),
    sectorCount: totals.sectors.filter((sector) => sector.count > 0).length,
    openPlaceCount: markets.filter((market) => market.sessionState === "OPEN").length,
    placeCount: markets.length,
    nextSession: first === undefined ? null : { name: first.name, at: first.nextChangeAt },
  };
}
