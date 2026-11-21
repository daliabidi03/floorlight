import { describe, expect, it } from "vitest";

import type { InstrumentSummary, MarketResponse } from "@/shared/lib/api/generated/market-engine";

import { marketsOverviewOf } from "./markets-overview";

function instrument(
  symbol: string,
  assetClass: InstrumentSummary["assetClass"],
  marketCode: string,
  isTradable = true,
): InstrumentSummary {
  return {
    symbol,
    name: symbol,
    assetClass,
    marketCode,
    currency: "USD",
    tickSize: "0.01",
    lotSize: "1",
    isTradable,
    quoteProvider: null,
    quoteDelayMinutes: null,
    sector: null,
    sectorLabel: null,
    isFeatured: false,
  };
}

function market(
  code: string,
  sessionState: MarketResponse["sessionState"],
  nextSessionState: MarketResponse["nextSessionState"],
  nextChangeAt: string,
): MarketResponse {
  return {
    code,
    name: `Place ${code}`,
    timezone: "UTC",
    sessionState,
    nextChangeAt,
    nextSessionState,
    sessions: [],
    upcomingCalendarDays: [],
    calendarSource: null,
    calendarUntil: null,
    scheduleNote: null,
    city: null,
    latitude: null,
    longitude: null,
    referenceSymbol: null,
  };
}

describe("marketsOverviewOf (EXT-226)", () => {
  it("compte les instruments, les négociables, les actions et leurs places, comme à la main", () => {
    const overview = marketsOverviewOf(
      [
        instrument("KO", "EQUITY", "XNYS"),
        instrument("MC", "EQUITY", "XPAR"),
        instrument("IBM", "EQUITY", "XNYS"),
        instrument("GC", "COMMODITY", "XCOM"),
        instrument("SPX", "INDEX", "XNYS", false),
      ],
      [],
    );
    // 5 instruments, dont 4 négociables (l'indice ne l'est pas) ; 3 actions sur 2 places
    expect(overview).toMatchObject({
      instrumentCount: 5,
      tradableCount: 4,
      equityCount: 3,
      equityPlaceCount: 2,
    });
  });

  it("compte les places en séance et trouve la prochaine séance, pré-ouverture comprise", () => {
    const overview = marketsOverviewOf(
      [],
      [
        market("XNYS", "OPEN", "CLOSED", "2026-11-23T21:00:00Z"),
        market("XTKS", "CLOSED", "PRE_OPEN", "2026-11-23T23:00:00Z"),
        market("XPAR", "PRE_OPEN", "OPEN", "2026-11-23T08:00:00Z"),
        market("XLON", "CLOSED", "OPEN", "2026-11-24T08:00:00Z"),
      ],
    );
    // Une seule place en séance ; la place de Paris passe en séance la première (08:00 UTC)
    expect(overview.openPlaceCount).toBe(1);
    expect(overview.placeCount).toBe(4);
    expect(overview.nextSession).toEqual({ name: "Place XPAR", at: "2026-11-23T08:00:00Z" });
  });

  it("ne donne aucune prochaine séance quand toutes les places sont ouvertes", () => {
    const overview = marketsOverviewOf(
      [],
      [market("XNYS", "OPEN", "CLOSED", "2026-11-23T21:00:00Z")],
    );
    expect(overview.nextSession).toBeNull();
  });
});
