import { describe, expect, it } from "vitest";

import { TOWER_BASE, shareY, towerBand } from "./tower-geometry";

describe("géométrie de la tour du capital", () => {
  it("place les parts entières sur les étages et s'arrête à 100 %", () => {
    expect(shareY(0)).toBe(TOWER_BASE);
    expect(shareY(0.6)).toBe(TOWER_BASE - 150);
    expect(shareY(1.8)).toBe(shareY(1));
    expect(shareY(-0.2)).toBe(TOWER_BASE);
  });

  it("garde une part infime visible et n'allume rien sans écart", () => {
    expect(towerBand(0.2, 0.2001).height).toBe(3);
    expect(towerBand(0.2, 0.2).height).toBe(0);
    expect(towerBand(0.5, 0.1).height).toBe(0);
  });
});
