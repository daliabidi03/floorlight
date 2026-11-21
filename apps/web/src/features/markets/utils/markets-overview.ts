import type { InstrumentSummary, MarketResponse } from "@/shared/lib/api/generated/market-engine";

/** Les chiffres de « Vue d'ensemble des marchés » (EXT-226), lus dans le catalogue et les places. */
export interface MarketsOverview {
  instrumentCount: number;
  /** Instruments qu'on peut acheter ou vendre (pas un indice). */
  tradableCount: number;
  equityCount: number;
  /** Places où cotent ces actions. */
  equityPlaceCount: number;
  openPlaceCount: number;
  placeCount: number;
  /** La place qui ouvre (ou entre en pré-ouverture) la première ; null si aucune. */
  nextSession: { name: string; at: string } | null;
}

/**
 * Compte le catalogue actif et les places (EXT-226) : rien n'est estimé, chaque nombre se refait à
 * la main sur les deux listes. Une place « ouverte » est en séance (`OPEN`), pas en pré-ouverture.
 */
export function marketsOverviewOf(
  instruments: readonly InstrumentSummary[],
  markets: readonly MarketResponse[],
): MarketsOverview {
  const equities = instruments.filter((instrument) => instrument.assetClass === "EQUITY");
  const upcoming = markets
    .filter((market) => market.sessionState !== "OPEN" && market.nextSessionState !== "CLOSED")
    .toSorted((left, right) => left.nextChangeAt.localeCompare(right.nextChangeAt));
  const first = upcoming[0];
  return {
    instrumentCount: instruments.length,
    tradableCount: instruments.filter((instrument) => instrument.isTradable).length,
    equityCount: equities.length,
    equityPlaceCount: new Set(equities.map((instrument) => instrument.marketCode)).size,
    openPlaceCount: markets.filter((market) => market.sessionState === "OPEN").length,
    placeCount: markets.length,
    nextSession: first === undefined ? null : { name: first.name, at: first.nextChangeAt },
  };
}
