import { describe, expect, it } from "vitest";

import type { MarginReportResponse } from "@/shared/lib/api/generated/risk-lab";

import { deficitOf } from "./margin-text";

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

describe("déficit d'un produit", () => {
  it("ne dit rien quand les primes paient les sinistres", () => {
    expect(deficitOf(reportWith(900))).toBeNull();
  });

  it("donne le montant quand les sinistres dépassent les primes", () => {
    expect(deficitOf(reportWith(1_040))).toMatch(/ont coûté 40,00.*EUR de plus que les primes/);
  });
});
