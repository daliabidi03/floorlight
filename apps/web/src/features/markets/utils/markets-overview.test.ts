import { describe, expect, it } from "vitest";

import type { MarketResponse } from "@/shared/lib/api/generated/market-engine";

import { type CatalogueTotals, marketsOverviewOf } from "./markets-overview";

const NO_TOTALS: CatalogueTotals = {
  instrumentCount: 0,
  assetClasses: [],
  sectors: [],
  realShare: null,
};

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
  it("lit les instruments, les indices, les actions et leurs secteurs dans les totaux du serveur", () => {
    const overview = marketsOverviewOf(
      {
        instrumentCount: 1105,
        assetClasses: [
          { value: "EQUITY", count: 956 },
          { value: "INDEX", count: 49 },
          { value: "BOND", count: 40 },
        ],
        // Un secteur sans instrument avec les filtres du moment ne compte pas
        sectors: [
          { value: "ENERGY", count: 50 },
          { value: "FINANCIALS", count: 120 },
          { value: "UTILITIES", count: 0 },
        ],
        realShare: 0.933,
      },
      [],
    );
    expect(overview).toMatchObject({
      instrumentCount: 1105,
      indexCount: 49,
      equityCount: 956,
      sectorCount: 2,
    });
    // Une classe absente des totaux compte 0 (EXT-231)
    expect(overview.countsByClass).toEqual({
      EQUITY: 956,
      BOND: 40,
      COMMODITY: 0,
      FOREX: 0,
      INDEX: 49,
    });
  });

  it("compte les places en séance et trouve la prochaine séance, pré-ouverture comprise", () => {
    const overview = marketsOverviewOf(NO_TOTALS, [
      market("XNYS", "OPEN", "CLOSED", "2026-11-23T21:00:00Z"),
      market("XTKS", "CLOSED", "PRE_OPEN", "2026-11-23T23:00:00Z"),
      market("XPAR", "PRE_OPEN", "OPEN", "2026-11-23T08:00:00Z"),
      market("XLON", "CLOSED", "OPEN", "2026-11-24T08:00:00Z"),
    ]);
    // Une seule place en séance ; la place de Paris passe en séance la première (08:00 UTC)
    expect(overview.openPlaceCount).toBe(1);
    expect(overview.placeCount).toBe(4);
    expect(overview.nextSession).toEqual({ name: "Place XPAR", at: "2026-11-23T08:00:00Z" });
  });

  it("ne donne aucune prochaine séance quand toutes les places sont ouvertes", () => {
    const overview = marketsOverviewOf(NO_TOTALS, [
      market("XNYS", "OPEN", "CLOSED", "2026-11-23T21:00:00Z"),
    ]);
    expect(overview.nextSession).toBeNull();
  });
});
