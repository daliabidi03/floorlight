import { describe, expect, it } from "vitest";

import { fakePulse } from "@/test/fake-command-center";

import { regimeLabel, regimeSentence, regimeTone } from "./regime-text";

const REGIME = fakePulse().regime;

/** Le format français met des espaces insécables (« 11,49 % ») : comparés comme des espaces. */
function plain<T>(value: T): T {
  return JSON.parse(JSON.stringify(value).replace(/[\u00a0\u202f]/g, " ")) as T;
}

describe("régime du marché dit en clair (F-MKT-26)", () => {
  it("dit le sens et la force, et le neutre sans force", () => {
    if (REGIME === null) {
      throw new Error("régime attendu");
    }
    expect(regimeLabel(REGIME)).toBe("Régime haussier modéré");
    expect(regimeLabel({ ...REGIME, direction: "FALLING", strength: "STRONG" })).toBe(
      "Régime baissier marqué",
    );
    expect(regimeLabel({ ...REGIME, direction: "NEUTRAL", strength: null })).toBe(
      "Régime sans tendance nette",
    );
    expect(regimeTone({ ...REGIME, direction: "FALLING" })).toBe("down");
  });

  it("construit une phrase d'une ligne avec les trois mesures, et sans celles qui manquent", () => {
    if (REGIME === null) {
      throw new Error("régime attendu");
    }
    expect(plain(regimeSentence(REGIME))).toBe(
      "58 % des instruments en hausse, grands indices +2,1 % en 20 séances, volatilité basse.",
    );
    expect(
      plain(regimeSentence({ ...REGIME, advancingShare: null, volatilityLevel: "HIGH" })),
    ).toBe("Grands indices +2,1 % en 20 séances, volatilité élevée.");
  });
});
