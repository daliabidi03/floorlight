import { describe, expect, it } from "vitest";

import { arcPoints, facingLongitude, fibonacciCoordinates, toSpherePoint } from "./globe-geometry";

function length([x, y, z]: [number, number, number]): number {
  return Math.hypot(x, y, z);
}

describe("géométrie de la planète en 3D", () => {
  it("place le méridien 0 face à +Z, l'est vers +X et le nord vers +Y", () => {
    const [x0, y0, z0] = toSpherePoint(0, 0);
    expect([x0, y0, z0].map((value) => Number(value.toFixed(6)))).toEqual([0, 0, 1]);
    const [xEast] = toSpherePoint(90, 0);
    expect(xEast).toBeCloseTo(1);
    const [, yNorth] = toSpherePoint(0, 90);
    expect(yNorth).toBeCloseTo(1);
  });

  it("répartit les points également : autant au nord qu'au sud", () => {
    const points = fibonacciCoordinates(1_000);
    expect(points).toHaveLength(1_000);
    expect(points.filter(([, latitude]) => latitude > 0)).toHaveLength(500);
    expect(points.every(([longitude]) => Math.abs(longitude) <= 180)).toBe(true);
  });

  it("un arc part de la première ville, arrive à la seconde et s'élève entre les deux", () => {
    const tunis = toSpherePoint(10.18, 36.8);
    const tokyo = toSpherePoint(139.69, 35.68);
    const arc = arcPoints(tunis, tokyo, 32);

    expect(arc).toHaveLength(33);
    expect(length(arc[0] ?? [0, 0, 0])).toBeCloseTo(1);
    expect(length(arc[32] ?? [0, 0, 0])).toBeCloseTo(1);
    expect(arc[0]?.[0]).toBeCloseTo(tunis[0]);
    expect(arc[32]?.[2]).toBeCloseTo(tokyo[2]);
    expect(length(arc[16] ?? [0, 0, 0])).toBeGreaterThan(1.05);
  });

  it("présente le milieu des villes ouvertes, même de part et d'autre du 180e méridien", () => {
    expect(facingLongitude([0, 20], 100)).toBeCloseTo(10);
    expect(Math.abs(facingLongitude([170, -170], 0))).toBeCloseTo(180);
    expect(facingLongitude([], 42)).toBe(42);
  });
});
