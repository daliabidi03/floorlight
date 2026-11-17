import { describe, expect, it } from "vitest";

import {
  basisPointsToShare,
  percentToBasisPoints,
  policyRuleText,
  totalBasisPoints,
} from "./structuring-text";

const SPACES = /\s/g;

describe("Textes et parts de la structuration (EXT-145)", () => {
  it("lit un pourcentage français en points de base exacts", () => {
    expect(percentToBasisPoints("25")).toBe(2500);
    expect(percentToBasisPoints("12,5")).toBe(1250);
    expect(percentToBasisPoints("0,01")).toBe(1);
    expect(percentToBasisPoints("")).toBeNull();
    expect(percentToBasisPoints("1,234")).toBeNull();
    expect(percentToBasisPoints("-5")).toBeNull();
  });

  it("additionne sans erreur d'arrondi : 33,33 + 33,33 + 33,34 = 100 %", () => {
    expect(totalBasisPoints(["33,33", "33,33", "33,34"])).toBe(10_000);
    expect(totalBasisPoints(["50", "abc"])).toBeNull();
  });

  it("rend la part attendue par l'API", () => {
    expect(basisPointsToShare(2500)).toBe("0.2500");
    expect(basisPointsToShare(10_000)).toBe("1.0000");
  });

  it("écrit une règle en clair", () => {
    const text = policyRuleText({
      kind: "MAX_SECTOR_WEIGHT",
      target: null,
      threshold: "0.3000",
      severity: "WARN",
    });
    expect(text.replace(SPACES, " ")).toBe("Chaque secteur : 30 % au plus, avertissement");
    const zone = policyRuleText({
      kind: "MAX_ZONE_WEIGHT",
      target: "EUROPE",
      threshold: "0.5000",
      severity: "BLOCK",
    });
    expect(zone.replace(SPACES, " ")).toBe("Europe : 50 % au plus, blocage");
  });
});
