import { describe, expect, it } from "vitest";

import {
  allocatedBasisPoints,
  draftColorRanks,
  draftLineState,
  draftSlices,
} from "./draft-allocation";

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

  it("donne à chaque ligne la couleur de sa part dans l'anneau, rangée de la plus grande à la plus petite", () => {
    // MSFT (60 %) est la plus grande part : rang 0 ; AAPL (30 %) : rang 1 ; les deux autres ne
    // sont pas dessinées
    expect(
      draftColorRanks([
        { symbol: "AAPL", percent: "30" },
        { symbol: "msft", percent: "60" },
        { symbol: "", percent: "" },
        { symbol: "KO", percent: "abc" },
      ]),
    ).toEqual([1, 0, null, null]);
  });

  it("donne la couleur d'« Autres » aux lignes réunies au-delà de six parts", () => {
    // Sept parts : les cinq plus grandes gardent leur rang (0 à 4), F et G sont réunies dans
    // « Autres », sixième part (rang 5) ; D et E, égales, restent dans l'ordre saisi
    const percents = ["30", "20", "15", "10", "10", "8", "7"];
    expect(
      draftColorRanks(
        percents.map((percent, index) => ({ symbol: "ABCDEFG".charAt(index), percent })),
      ),
    ).toEqual([0, 1, 2, 3, 4, 5, 5]);
  });

  it("dit l'état de chaque ligne saisie", () => {
    expect(draftLineState({ symbol: "AAPL", percent: "12,5" })).toBe("READY");
    expect(draftLineState({ symbol: "AAPL", percent: "" })).toBe("SHARE_TO_REVIEW");
    expect(draftLineState({ symbol: "AAPL", percent: "0" })).toBe("SHARE_TO_REVIEW");
    expect(draftLineState({ symbol: "AAPL", percent: "abc" })).toBe("SHARE_TO_REVIEW");
    expect(draftLineState({ symbol: " ", percent: "40" })).toBe("SYMBOL_MISSING");
    expect(draftLineState({ symbol: "", percent: "" })).toBe("EMPTY");
  });

  it("additionne les parts lisibles, même quand une ligne est incomplète", () => {
    // 40 + 30 + 20 = 90 % = 9 000 points de base ; la part vide et la part illisible n'y entrent pas
    expect(
      allocatedBasisPoints([
        { symbol: "AAPL", percent: "40" },
        { symbol: "MSFT", percent: "30" },
        { symbol: "KO", percent: "20" },
        { symbol: "JNJ", percent: "" },
        { symbol: "XOM", percent: "abc" },
      ]),
    ).toBe(9000);
    expect(allocatedBasisPoints([{ symbol: "AAPL", percent: "" }])).toBeNull();
  });
});
