import { describe, expect, it } from "vitest";

import { directionText, isThresholdOrdered, percentInput, ratioOf } from "./stress-thresholds";

describe("Seuils des zones", () => {
  it("passe d'un ratio à ce que l'on saisit, et retour", () => {
    expect(percentInput(0.12)).toBe("12");
    expect(percentInput(0.005)).toBe("0,5");
    expect(ratioOf("12,5")).toBeCloseTo(0.125);
    expect(ratioOf("-1")).toBeCloseTo(-0.01);
  });

  it("refuse ce qui n'est pas un nombre", () => {
    expect(ratioOf("")).toBeNull();
    expect(ratioOf("douze")).toBeNull();
  });

  it("met l'orange au-dessus du rouge pour un indicateur qui se dégrade en baissant", () => {
    expect(isThresholdOrdered(true, 0.12, 0.1)).toBe(true);
    expect(isThresholdOrdered(true, 0.1, 0.12)).toBe(false);
    expect(directionText({ isLowBad: true })).toContain("orange au-dessus de rouge");
  });

  it("met l'orange en dessous du rouge pour un indicateur qui se dégrade en montant", () => {
    expect(isThresholdOrdered(false, 0.15, 0.2)).toBe(true);
    expect(isThresholdOrdered(false, 0.2, 0.2)).toBe(false);
    expect(directionText({ isLowBad: false })).toContain("orange en dessous de rouge");
  });
});
