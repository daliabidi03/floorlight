import { describe, expect, it } from "vitest";

import { positionWeightOf } from "./position-weight";

describe("positionWeightOf (F-PRF-04, EXT-228)", () => {
  it("rapporte la valeur de la position à la valeur totale du portefeuille", () => {
    // 2 500 USD dans un portefeuille de 10 000 USD : 25 %
    expect(positionWeightOf("2500.00", "10000.00")).toBe(0.25);
  });

  it("ne donne aucun poids sans cours ou sans valeur totale", () => {
    expect(positionWeightOf(null, "10000.00")).toBeNull();
    expect(positionWeightOf("2500.00", "0")).toBeNull();
  });
});
