import { describe, expect, it } from "vitest";

import { decimalsOf, formatPrice } from "./price-format";

const normalizeSpaces = (text: string) => text.replace(/\s/g, " ");

describe("prix au pas de cotation", () => {
  it.each([
    ["0.01", 2],
    ["0.001", 3],
    ["0.00001", 5],
    ["0.005", 3],
    ["0.0005", 4],
    ["0.1", 1],
    ["1", 0],
  ])("le pas %s donne %d décimales", (tickSize, decimals) => {
    expect(decimalsOf(tickSize)).toBe(decimals);
  });

  it("affiche le prix exact au format fr-FR", () => {
    expect(normalizeSpaces(formatPrice("4074.4", "0.1"))).toBe("4 074,4");
    expect(formatPrice("6.6630", "0.0005")).toBe("6,6630");
    expect(formatPrice("1.11306", "0.00001")).toBe("1,11306");
  });
});
