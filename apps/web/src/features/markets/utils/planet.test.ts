import { describe, expect, it } from "vitest";

import type { PublicPlaceResponse } from "@/shared/lib/api/generated/market-engine";

import {
  citiesByName,
  cityOptionText,
  liveCityChips,
  MAX_CITY_CHIPS,
  nextOpening,
  openFlows,
  openPlacesText,
  overTheCounter,
  placeHubs,
  planetTakeaway,
} from "./planet";

function place(overrides: Partial<PublicPlaceResponse>): PublicPlaceResponse {
  return {
    code: "NYSE",
    name: "New York Stock Exchange",
    city: "New York",
    latitude: 40.75,
    longitude: -73.98,
    timezone: "America/New_York",
    sessionState: "CLOSED",
    nextChangeAt: "2026-10-29T13:30:00Z",
    nextSessionState: "OPEN",
    referenceSymbol: "SPX",
    referenceName: "S&P 500",
    instruments: [],
    officialOrigin: null,
    ...overrides,
  };
}

const PLACES = [
  place({ code: "NYSE", sessionState: "CLOSED", nextChangeAt: "2026-10-29T13:30:00Z" }),
  place({ code: "ICE_US_COFFEE", name: "ICE Futures U.S., café", sessionState: "OPEN" }),
  place({
    code: "EURONEXT_PARIS",
    name: "Euronext Paris",
    city: "Paris",
    latitude: 48.87,
    longitude: 2.33,
    sessionState: "OPEN",
  }),
  place({
    code: "TSE",
    name: "Bourse de Tokyo",
    city: "Tokyo",
    latitude: 35.69,
    longitude: 139.75,
    sessionState: "CLOSED",
    nextChangeAt: "2026-10-29T23:00:00Z",
    nextSessionState: "PRE_OPEN",
  }),
  place({
    code: "XETRA",
    name: "Xetra (Francfort)",
    city: "Francfort",
    latitude: 50.1,
    longitude: 8.68,
    sessionState: "OPEN",
  }),
  place({ code: "FOREX", name: "Marché des changes", city: null, latitude: null, longitude: null }),
];

describe("planète des marchés (EXT-11)", () => {
  it("regroupe les places par ville ; une ville s'allume dès qu'une de ses places ouvre", () => {
    const hubs = placeHubs(PLACES);

    expect(hubs.map((hub) => [hub.city, hub.places.length, hub.state])).toEqual([
      ["New York", 2, "OPEN"],
      ["Paris", 1, "OPEN"],
      ["Tokyo", 1, "CLOSED"],
      ["Francfort", 1, "OPEN"],
    ]);
  });

  it("met à part les marchés de gré à gré, sans lieu unique", () => {
    expect(overTheCounter(PLACES).map((each) => each.code)).toEqual(["FOREX"]);
  });

  it("relie les villes ouvertes d'ouest en est", () => {
    const flows = openFlows(placeHubs(PLACES));

    expect(flows.map(([from, to]) => `${from.city} → ${to.city}`)).toEqual([
      "New York → Paris",
      "Paris → Francfort",
    ]);
  });

  it("trouve la prochaine place à ouvrir, et l'annonce dans l'heure de l'utilisateur", () => {
    expect(nextOpening(PLACES)?.code).toBe("NYSE");
    expect(planetTakeaway(PLACES, "Africa/Tunis")).toBe(
      "3 marchés sur 6 sont ouverts en ce moment ; prochaine ouverture : New York (New York Stock Exchange) à 14:30, votre heure.",
    );
    expect(
      planetTakeaway(
        [
          place({ sessionState: "CLOSED", nextSessionState: "CLOSED" }),
          place({ code: "TSE", sessionState: "CLOSED", nextSessionState: "CLOSED" }),
        ],
        "UTC",
      ),
    ).toBe("aucun marché n'est ouvert en ce moment (2 suivis).");
  });
});

describe("villes sous la carte : une liste et quelques pastilles (EXT-73)", () => {
  it("ne montre en pastilles que les villes vivantes, la plus grande place d'abord", () => {
    const hubs = placeHubs(PLACES);

    expect(liveCityChips(hubs).map((hub) => hub.city)).toEqual(["New York", "Francfort", "Paris"]);
    expect(citiesByName(hubs).map((hub) => hub.city)).toEqual([
      "Francfort",
      "New York",
      "Paris",
      "Tokyo",
    ]);
    const newYork = hubs.find((hub) => hub.city === "New York");
    expect(newYork === undefined ? "" : openPlacesText(newYork)).toBe("1 marché ouvert sur 2");
    expect(newYork === undefined ? "" : cityOptionText(newYork)).toBe("New York : 1 ouvert sur 2");
  });

  it("met les villes ouvertes avant celles en pré-ouverture, jamais une ville à 0 au milieu (EXT-241, V-05)", () => {
    const hubs = placeHubs([
      place({ code: "XBUE", city: "Buenos Aires", sessionState: "PRE_OPEN" }),
      place({ code: "XBUE2", city: "Buenos Aires", sessionState: "PRE_OPEN" }),
      place({ code: "XAMS", city: "Amsterdam", sessionState: "OPEN" }),
      place({ code: "XZAG", city: "Zagreb", sessionState: "OPEN" }),
    ]);

    expect(liveCityChips(hubs).map((hub) => hub.city)).toEqual([
      "Amsterdam",
      "Zagreb",
      "Buenos Aires",
    ]);
  });

  it("n'en montre jamais plus de douze, même quand tout est ouvert", () => {
    const many = Array.from({ length: 30 }, (_, index) =>
      place({ code: `P${String(index)}`, city: `Ville ${String(index)}`, sessionState: "OPEN" }),
    );

    expect(liveCityChips(placeHubs(many))).toHaveLength(MAX_CITY_CHIPS);
  });
});
