import { describe, expect, it } from "vitest";

import { scaleOf } from "./logo-fit";

describe("scaleOf", () => {
  it("agrandit un logo entouré de marge sans dépasser le carré", () => {
    expect(scaleOf(0.84, 0.3)).toBeCloseTo(1.119, 3);
  });

  it("laisse une image qui remplit déjà le carré", () => {
    expect(scaleOf(1, 1)).toBe(1);
  });

  it("borne l'agrandissement d'un très petit dessin, et ignore une image vide", () => {
    expect(scaleOf(0.2, 0.2)).toBe(1.35);
    expect(scaleOf(0, 0)).toBe(1);
  });
});
