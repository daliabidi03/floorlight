import { describe, expect, it } from "vitest";

import { monogramOf } from "./monogram";

describe("monogramme d'un instrument sans image (EXT-65)", () => {
  it("prend les initiales des deux premiers mots du nom", () => {
    expect(monogramOf("Société Tunisienne de Verreries", "SOTUV")).toBe("ST");
    expect(monogramOf("SFBT", "SFBT")).toBe("S");
    expect(monogramOf("l'Air liquide", "AL")).toBe("LA");
  });

  it("prend le symbole quand le nom ne commence par aucune lettre", () => {
    expect(monogramOf("3 000 / 500", "XYZ")).toBe("XY");
  });
});
