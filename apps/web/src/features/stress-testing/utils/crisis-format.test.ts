import { describe, expect, it } from "vitest";

import { crisisDateText, figureText } from "./crisis-format";

describe("dates et chiffres d'une fiche de crise (EXT-164)", () => {
  it("garde la précision de la source : jour, mois ou année", () => {
    expect(crisisDateText("1997-07-02")).toBe("2 juillet 1997");
    expect(crisisDateText("2001-03")).toBe("mars 2001");
    expect(crisisDateText("2011")).toBe("2011");
  });

  it("écrit un chiffre en français, avec son unité", () => {
    expect(figureText(-7.61, "%")).toMatch(/^−?-?7,6\s%$/);
    expect(figureText(2.3, "points")).toMatch(/^\+2,3 points$/);
  });
});
