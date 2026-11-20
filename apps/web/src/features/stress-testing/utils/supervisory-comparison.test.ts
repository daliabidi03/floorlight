import { describe, expect, it } from "vitest";

import { axisMaximum, countryName, depletionText, gapText } from "./supervisory-comparison";

const SPACE = /\s/g;
const plain = (text: string) => text.replace(SPACE, " ");

describe("la comparaison à l'EBA (EXT-173)", () => {
  it("écrit les pays en français et les baisses en points", () => {
    expect(countryName("FR")).toBe("France");
    expect(countryName("Tunisie")).toBe("Tunisie");
    expect(plain(depletionText(2.64))).toBe("2,6 pts");
    expect(plain(depletionText(0.8))).toBe("0,8 pt");
    expect(plain(gapText(1.5))).toBe("+1,5 pt");
    expect(plain(gapText(-2.1))).toBe("-2,1 pts");
  });

  it("arrondit le bout d'axe au multiple de deux au-dessus", () => {
    expect(axisMaximum([2.6, 10.7, 4.4])).toBe(12);
    expect(axisMaximum([])).toBe(2);
  });
});
