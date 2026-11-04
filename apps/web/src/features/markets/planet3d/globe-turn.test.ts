import { describe, expect, it } from "vitest";

import { shortestTurn } from "./globe-scene";

const DEGREES_TO_RADIANS = Math.PI / 180;

describe("shortestTurn", () => {
  it("va de Tokyo à New York par le chemin le plus court, pas par un tour complet", () => {
    const tokyo = 140 * DEGREES_TO_RADIANS;
    const newYork = -74 * DEGREES_TO_RADIANS;

    // 360 - 214 = 146 degrés, en passant par le Pacifique
    expect(shortestTurn(tokyo, newYork) / DEGREES_TO_RADIANS).toBeCloseTo(146);
  });

  it("ne tourne pas quand le globe est déjà en face", () => {
    expect(shortestTurn(1, 1)).toBeCloseTo(0);
  });
});
