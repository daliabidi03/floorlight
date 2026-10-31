import { describe, expect, it } from "vitest";

import { indexAt, lastValue, linePath, spreadLabels } from "./line-chart-geometry";

describe("géométrie des courbes", () => {
  it("trace une courbe point par point et la coupe là où une valeur manque", () => {
    const path = linePath(
      [10, 20, null, 40],
      (index) => index * 10,
      (value) => 100 - value,
    );

    expect(path).toBe("M 0.0 90.0 L 10.0 80.0 M 30.0 60.0");
  });

  it("trouve le jour le plus proche du pointeur, sans sortir du graphique", () => {
    expect(indexAt(40, 40, 400, 5)).toBe(0);
    expect(indexAt(140, 40, 400, 5)).toBe(1);
    expect(indexAt(9999, 40, 400, 5)).toBe(4);
    expect(indexAt(0, 40, 400, 5)).toBe(0);
    expect(indexAt(100, 40, 400, 1)).toBe(0);
  });

  it("donne la dernière valeur connue d'une série", () => {
    expect(lastValue([1, 2, null])).toEqual({ index: 1, value: 2 });
    expect(lastValue([null, null])).toBeNull();
  });

  it("écarte les étiquettes trop proches, sans sortir du graphique", () => {
    expect(spreadLabels([50, 52, 120], 14, 0, 200)).toEqual([50, 64, 120]);
    // Trop bas : repoussées vers le haut, dans l'ordre
    expect(spreadLabels([195, 198], 14, 0, 200)).toEqual([186, 200]);
    // L'ordre d'entrée est gardé : chaque étiquette reste à sa courbe
    expect(spreadLabels([120, 50], 14, 0, 200)).toEqual([120, 50]);
  });
});
