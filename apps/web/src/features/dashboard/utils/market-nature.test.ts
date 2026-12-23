import { describe, expect, it } from "vitest";

import { isRealDelayed, natureKindsOf } from "./market-nature";

describe("nature des cours d'une mesure (EXT-243, relecture n° 2)", () => {
  it("ne dit rien de plus en réel différé, sauf un historique synthétique", () => {
    expect(natureKindsOf("REAL_DELAYED", false)).toEqual([]);
    expect(natureKindsOf("REAL_DELAYED", true)).toEqual(["synthetic"]);
  });

  it("dit « Simulé » ou « Rejeu » hors du réel différé", () => {
    expect(natureKindsOf("SIMULATED", false)).toEqual(["simulated"]);
    expect(natureKindsOf("HISTORICAL_REPLAY", true)).toEqual(["replay", "synthetic"]);
    expect(isRealDelayed("SIMULATED")).toBe(false);
    expect(isRealDelayed("REAL_DELAYED")).toBe(true);
  });
});
