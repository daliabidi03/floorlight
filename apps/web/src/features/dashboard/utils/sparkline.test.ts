import { describe, expect, it } from "vitest";

import { sparklineShape } from "./sparkline";

describe("mini-courbe de l'en-tête", () => {
  it("place la valeur la plus haute en haut et la plus basse en bas, avec une marge de 3", () => {
    // 100 px sur 30 : 3 valeurs à x = 0, 50, 100 ; 10 (la plus basse) à y = 27, 20 (la plus haute) à y = 3
    const shape = sparklineShape([10, 20, 15], 100, 30);

    expect(shape.points).toBe("0,27 50,3 100,15");
    expect(shape.last).toEqual({ x: 100, y: 15 });
  });

  it("trace une série plate au milieu, et rien sous deux valeurs", () => {
    expect(sparklineShape([5, 5], 40, 20).points).toBe("0,10 40,10");
    expect(sparklineShape([5], 40, 20)).toEqual({ points: "", last: null });
    expect(sparklineShape([], 40, 20)).toEqual({ points: "", last: null });
  });
});
