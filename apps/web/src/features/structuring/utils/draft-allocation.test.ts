import { describe, expect, it } from "vitest";

import { draftSlices } from "./draft-allocation";

describe("aperçu de la répartition saisie (EXT-236)", () => {
  it("ne dessine que les lignes qui ont un symbole et une part lisible, telles quelles", () => {
    expect(
      draftSlices([
        { symbol: " aapl ", percent: "60" },
        { symbol: "", percent: "10" },
        { symbol: "MSFT", percent: "abc" },
        { symbol: "AIR", percent: "0" },
        { symbol: "KO", percent: "12,5" },
      ]),
    ).toEqual([
      { key: "0-AAPL", label: "AAPL", weight: 0.6 },
      { key: "4-KO", label: "KO", weight: 0.125 },
    ]);
  });
});
