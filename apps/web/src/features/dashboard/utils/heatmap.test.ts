import { describe, expect, it } from "vitest";

import { heatFill, heatLevel, strongestMoves } from "./heatmap";

describe("carte de chaleur (EXT-42)", () => {
  it("monte d'un palier à 0,25 %, 1 % et 2 %, dans les deux sens", () => {
    expect(heatLevel(0.001)).toBe(0);
    expect(heatLevel(0.0025)).toBe(1);
    expect(heatLevel(-0.012)).toBe(2);
    expect(heatLevel(0.031)).toBe(3);
  });

  it("teinte une hausse en vert, une baisse en rouge, rien sans mouvement", () => {
    expect(heatFill(0.015)).toBe("bg-gain/20");
    expect(heatFill(-0.025)).toBe("bg-loss/30");
    expect(heatFill(0)).toBe("bg-surface-2");
  });

  it("garde les plus fortes variations, dans les deux sens, de la plus forte à la plus faible", () => {
    const moves = [
      { symbol: "KO", ratio: 0.0025 },
      { symbol: "AIR", ratio: -0.0116 },
      { symbol: "SAP", ratio: 0.03 },
      { symbol: "MC", ratio: -0.0004 },
    ];
    expect(strongestMoves(moves, (move) => move.ratio, 3).map((move) => move.symbol)).toEqual([
      "SAP",
      "AIR",
      "KO",
    ]);
    expect(strongestMoves(moves, (move) => move.ratio, 10)).toHaveLength(4);
  });
});
