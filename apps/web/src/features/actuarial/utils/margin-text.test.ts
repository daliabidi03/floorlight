import { describe, expect, it } from "vitest";

import type { MarginReportResponse } from "@/shared/lib/api/generated/risk-lab";

import { observedGap } from "./margin-text";

function reportWith(observedClaims: number): MarginReportResponse {
  const premiums = 1_000;
  const line = {
    exposure: 100,
    premiums,
    expectedClaims: premiums,
    observedClaims,
    margin: 0,
    lossRatio: 1,
    observedRatio: observedClaims / premiums,
  };
  return { current: line, simulated: line, currency: "EUR" } as MarginReportResponse;
}

describe("écart entre le tarif et le réel", () => {
  it("compare seulement quand les primes paient les sinistres", () => {
    expect(observedGap(reportWith(900))).not.toContain("déficitaire");
  });

  it("dit le déficit et son montant quand les sinistres dépassent les primes", () => {
    expect(observedGap(reportWith(1_040))).toMatch(/Produit déficitaire : .*40,00.*EUR/);
  });
});
