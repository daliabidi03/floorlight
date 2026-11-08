import { describe, expect, it } from "vitest";

import {
  BROWSE_LIMIT,
  browse,
  filterInstruments,
  hasFilter,
  historyShortfall,
  NO_INSTRUMENT_FILTERS,
} from "./instrument-filter";

const INSTRUMENTS = [
  {
    symbol: "KO",
    name: "Coca-Cola",
    assetClass: "EQUITY" as const,
    marketCode: "NYSE",
    currency: "USD",
  },
  {
    symbol: "MC",
    name: "LVMH",
    assetClass: "EQUITY" as const,
    marketCode: "EURONEXT_PARIS",
    currency: "EUR",
  },
  {
    symbol: "EURUSD",
    name: "Euro / dollar",
    assetClass: "FOREX" as const,
    marketCode: "FX",
    currency: "USD",
  },
];

const KO_LINE = {
  symbol: "KO",
  name: "Coca-Cola",
  assetClass: "EQUITY" as const,
  marketCode: "NYSE",
  currency: "USD",
};

describe("choix de l'instrument sur tout le catalogue (EXT-33)", () => {
  it("filtre par classe, place et devise, ensemble", () => {
    expect(
      filterInstruments(INSTRUMENTS, { ...NO_INSTRUMENT_FILTERS, currency: "USD" }).map(
        (item) => item.symbol,
      ),
    ).toEqual(["KO", "EURUSD"]);
    expect(
      filterInstruments(INSTRUMENTS, {
        assetClass: "EQUITY",
        marketCode: "EURONEXT_PARIS",
        currency: "",
      }).map((item) => item.symbol),
    ).toEqual(["MC"]);
    expect(hasFilter(NO_INSTRUMENT_FILTERS)).toBe(false);
  });

  it("sans texte, parcourt les instruments filtrés par ordre alphabétique, cinquante au plus", () => {
    expect(browse(INSTRUMENTS).map((item) => item.name)).toEqual([
      "Coca-Cola",
      "Euro / dollar",
      "LVMH",
    ]);
    const many = Array.from({ length: 80 }, (_, index) => ({
      ...KO_LINE,
      name: `N${String(index)}`,
    }));
    expect(browse(many)).toHaveLength(BROWSE_LIMIT);
  });

  it("dit avant le lancement qu'un historique est trop court, et de combien", () => {
    expect(historyShortfall({ symbol: "KO", sessions: 120 }, 554, "entraîner l'agent")).toBe(
      "KO n'a que 120 séances d'historique ; il en faut 554 pour entraîner l'agent. Choisissez un autre instrument.",
    );
    expect(historyShortfall({ symbol: "KO", sessions: 1260 }, 554, "entraîner l'agent")).toBeNull();
  });
});
