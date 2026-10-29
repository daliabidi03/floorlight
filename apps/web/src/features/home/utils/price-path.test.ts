import { describe, expect, it } from "vitest";

import { linePath, rangeOf, yOf } from "./price-path";

const BOX = { width: 100, height: 60, padding: 10 };

describe("géométrie de la trajectoire", () => {
  it("place le plus haut en haut et le plus bas en bas, marges comprises", () => {
    const range = rangeOf([100, 104, 98]);

    expect(range).toEqual({ low: 98, high: 104 });
    // Hauteur utile 60 - 2 × 10 = 40 : 104 → 10, 98 → 50, 101 → 10 + 40 × (1 - 3/6) = 30
    expect(yOf(104, range, BOX)).toBe(10);
    expect(yOf(98, range, BOX)).toBe(50);
    expect(yOf(101, range, BOX)).toBe(30);
  });

  it("dessine chaque point, à intervalles réguliers", () => {
    // Pas de 100 / 2 = 50
    expect(linePath([100, 104, 98], BOX)).toBe("M0.00 36.67 L50.00 10.00 L100.00 50.00");
  });

  it("garde le même nombre de points pendant l'arrivée : les absents restent sur le dernier arrivé", () => {
    expect(linePath([100, 104, 98], BOX, 2)).toBe("M0.00 36.67 L50.00 10.00 L50.00 10.00");
  });

  it("une trajectoire plate reste au milieu", () => {
    expect(linePath([100, 100], BOX)).toBe("M0.00 30.00 L100.00 30.00");
  });
});
