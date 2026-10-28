import { describe, expect, it } from "vitest";

import type { AdminInstrumentResponse } from "@/shared/lib/api/generated/market-engine";

import { filterManagedInstruments, rateFromPercent, termsSummary } from "./instrument-admin";

function instrument(overrides: Partial<AdminInstrumentResponse>): AdminInstrumentResponse {
  return {
    symbol: "KO",
    name: "Coca-Cola",
    assetClass: "EQUITY",
    marketCode: "NYSE",
    currency: "USD",
    tickSize: "0.01",
    lotSize: "1",
    description: "Action.",
    historySymbol: "KO",
    terms: { sector: "Consommation de base" },
    referencePrice: "91.18",
    isActive: true,
    version: 1,
    updatedAt: "2026-10-27T22:00:00Z",
    ...overrides,
  };
}

const TOTAL = instrument({ symbol: "TTE", name: "TotalEnergies", historySymbol: "TTE.PA" });
const SANOFI = instrument({ symbol: "SAN", name: "Sanofi", isActive: false });

describe("filterManagedInstruments", () => {
  it("cherche dans le symbole, le nom et le symbole chez le fournisseur", () => {
    const all = [instrument({}), TOTAL, SANOFI];

    expect(filterManagedInstruments(all, "energies", "all").map((item) => item.symbol)).toEqual([
      "TTE",
    ]);
    expect(filterManagedInstruments(all, "tte.pa", "all").map((item) => item.symbol)).toEqual([
      "TTE",
    ]);
    expect(filterManagedInstruments(all, "", "archived").map((item) => item.symbol)).toEqual([
      "SAN",
    ]);
  });
});

describe("termsSummary", () => {
  it("résume les caractéristiques de chaque classe", () => {
    expect(termsSummary(instrument({}))).toBe("Consommation de base");
    expect(termsSummary(instrument({ assetClass: "COMMODITY", terms: { unit: "baril" } }))).toBe(
      "Cotée par baril",
    );
    expect(
      termsSummary(
        instrument({ assetClass: "FOREX", terms: { baseCurrency: "EUR", quoteCurrency: "USD" } }),
      ),
    ).toBe("EUR / USD");
    expect(
      termsSummary(
        instrument({
          assetClass: "BOND",
          terms: { couponRate: "0.025", maturityDate: "2030-08-15" },
        }),
      ).replace(/[\u00a0\u202f]/g, " "),
    ).toBe("Coupon 2,50 %, échéance 15/08/2030");
  });
});

describe("rateFromPercent", () => {
  it("convertit un pourcentage saisi en taux décimal exact", () => {
    expect(rateFromPercent(2.5)).toBe("0.025");
    expect(rateFromPercent(3.75)).toBe("0.0375");
    expect(rateFromPercent(0)).toBe("0");
  });
});
