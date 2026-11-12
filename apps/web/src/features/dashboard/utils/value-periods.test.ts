import { describe, expect, it } from "vitest";

import { dailyMoves, pointsSince, VALUE_PERIODS } from "./value-periods";

const POINTS = [
  { day: "2026-11-09", value: "10000.00" },
  { day: "2026-11-10", value: "10120.00" },
  { day: "2026-11-11", value: "10050.50" },
  { day: "2026-11-12", value: "10090.50" },
];

describe("périodes de la courbe de valeur (EXT-89)", () => {
  it("propose les huit périodes demandées, dans l'ordre", () => {
    expect(VALUE_PERIODS.map((period) => period.short)).toEqual([
      "1J",
      "1S",
      "1M",
      "3M",
      "YTD",
      "1A",
      "5A",
      "Tout",
    ]);
  });

  it("garde les points depuis le jour de départ de la période", () => {
    expect(pointsSince(POINTS, "2026-11-11")).toEqual([
      { day: "2026-11-11", value: 10_050.5 },
      { day: "2026-11-12", value: 10_090.5 },
    ]);
  });

  it("donne la variation de chaque jour, calculée à la main : +120, −69,50, +40", () => {
    expect(dailyMoves(POINTS, 30).map((move) => move.value)).toEqual([120, -69.5, 40]);
    expect(dailyMoves(POINTS, 2).map((move) => move.day)).toEqual(["2026-11-11", "2026-11-12"]);
  });
});
