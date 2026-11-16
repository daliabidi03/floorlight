import { describe, expect, it } from "vitest";

import { countOf } from "./format";

describe("countOf", () => {
  it("accorde le nom au nombre, comme en français", () => {
    expect(countOf(0, "niveau réussi", "niveaux réussis")).toBe("0 niveau réussi");
    expect(countOf(1, "nouveau compte", "nouveaux comptes")).toBe("1 nouveau compte");
    expect(countOf(1200, "apprenant", "apprenants")).toBe("1 200 apprenants");
  });
});
