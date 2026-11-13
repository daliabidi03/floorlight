import { describe, expect, it } from "vitest";

import { formatSignedAmount } from "./currencies";

describe("montant signé d'un gain ou d'une perte (NFR-02)", () => {
  it("met le signe d'un gain, garde celui d'une perte, aucun signe pour zéro", () => {
    expect(formatSignedAmount("42.17", "USD")).toBe("+42,17 USD");
    expect(formatSignedAmount(-8.3, "USD")).toBe("-8,30 USD");
    expect(formatSignedAmount("0", "TND")).toBe("0,000 TND");
  });
});
