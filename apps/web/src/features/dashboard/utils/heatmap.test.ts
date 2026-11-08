import { describe, expect, it } from "vitest";

import { heatFill, heatLevel } from "./heatmap";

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
});
