import { describe, expect, it } from "vitest";

import {
  averageJump,
  changeOverOneYear,
  dailyMoveInBasisPoints,
  dailyVolatility,
  formatDuration,
  halfLifeInSessions,
  parameterEffect,
  replayedSessionSeconds,
  sessionsBetweenJumps,
  typicalJumpRange,
  typicalOrderCost,
} from "./parameter-effects";

/** Espaces insécables du format français, remplacées pour lire les phrases attendues. */
function plain(text: string | null): string | null {
  return text === null ? null : text.replace(/[\u202f\u00a0]/g, " ").replace(/\u2212/g, "-");
}

// Exemples calculés à la main : docs/formules.md, F-ADM-02 à F-ADM-04
describe("F-ADM-02 : aperçu des paramètres des modèles de prix", () => {
  it("donne l'écart-type d'une séance : 19 % par an font 1,197 % par séance", () => {
    expect(dailyVolatility(0.19)).toBeCloseTo(0.011968875, 9);
  });

  it("donne la variation moyenne sur un an : une dérive de 6 % fait +6,18 %", () => {
    expect(changeOverOneYear(0.06)).toBeCloseTo(0.0618365, 7);
  });

  it("espace les sauts : 0,5 saut par an, un saut toutes les 504 séances ; aucun à zéro", () => {
    expect(sessionsBetweenJumps(0.5)).toBe(504);
    expect(sessionsBetweenJumps(0)).toBeNull();
  });

  it("donne le saut moyen et la plage de deux sauts sur trois", () => {
    expect(averageJump(-0.04, 0.06)).toBeCloseTo(-0.0374796, 7);
    const range = typicalJumpRange(-0.04, 0.06);
    expect(range.low).toBeCloseTo(-0.0951626, 7);
    expect(range.high).toBeCloseTo(0.0202013, 7);
  });

  it("donne la demi-vie d'un écart à l'équilibre : κ = 0,5, 349,3 séances", () => {
    expect(halfLifeInSessions(0.5)).toBeCloseTo(349.346, 3);
  });

  it("donne le mouvement d'un facteur de courbe : 0,8 point par an, 5,04 points de base", () => {
    expect(dailyMoveInBasisPoints(0.008)).toBeCloseTo(5.0395, 4);
  });

  it("écrit la phrase de chaque paramètre, avec la valeur saisie", () => {
    const cocaCola = {
      drift: 0.06,
      volatility: 0.19,
      jumpIntensity: 0.5,
      jumpMean: -0.04,
      jumpVolatility: 0.06,
    };
    expect(plain(parameterEffect("drift", cocaCola, "USD"))).toBe(
      "En moyenne +6,2 % sur un an, hors hasard.",
    );
    expect(plain(parameterEffect("volatility", cocaCola, "USD"))).toBe(
      "Une séance typique : ±1,20 % (un écart-type).",
    );
    expect(plain(parameterEffect("jumpIntensity", cocaCola, "USD"))).toBe(
      "Un saut en moyenne toutes les 504 séances, environ 2,0 ans.",
    );
    expect(plain(parameterEffect("jumpMean", cocaCola, "USD"))).toBe(
      "Saut moyen du prix : -3,7 %.",
    );
    expect(plain(parameterEffect("jumpVolatility", cocaCola, "USD"))).toBe(
      "Deux sauts sur trois entre -9,5 % et +2,0 %.",
    );
    expect(plain(parameterEffect("meanReversion", { meanReversion: 0.5 }, "USD"))).toBe(
      "La moitié d'un écart à l'équilibre se résorbe en 349 séances, environ 1,4 an.",
    );
    expect(plain(parameterEffect("longTermPrice", { longTermPrice: 75 }, "USD"))).toBe(
      "Le prix est attiré vers 75,00 USD.",
    );
    expect(plain(parameterEffect("levelVolatility", { levelVolatility: 0.008 }, "USD"))).toBe(
      "Une séance typique : ±5,0 points de base.",
    );
  });

  it("ne dit rien tant qu'une valeur manque ou n'est pas un nombre", () => {
    expect(parameterEffect("volatility", { volatility: Number.NaN }, "USD")).toBeNull();
    expect(parameterEffect("jumpMean", { jumpMean: -0.04 }, "USD")).toBeNull();
    expect(parameterEffect("meanReversion", { meanReversion: 0 }, "USD")).toBeNull();
    expect(plain(parameterEffect("jumpIntensity", { jumpIntensity: 0 }, "USD"))).toBe(
      "Aucun saut : le prix suit un mouvement continu.",
    );
  });
});

describe("F-ADM-03 : coût d'un ordre égal à 1 % du volume quotidien", () => {
  it("additionne la demi-fourchette, les frais et le glissement : 20,37 pb pour les actions", () => {
    const equities = typicalOrderCost(5, 10, 0.5, 0.25);
    expect(equities.halfSpread).toBe(2.5);
    expect(equities.commission).toBe(10);
    expect(equities.impact).toBeCloseTo(7.87426, 5);
    expect(equities.total).toBeCloseTo(20.37426, 5);
    expect(typicalOrderCost(2, 0, 0.3, 0.08).total).toBeCloseTo(2.51186, 5);
  });

  it("plafonne le glissement à 5 %", () => {
    expect(typicalOrderCost(0, 0, 5, 3).impact).toBe(500);
  });
});

describe("F-ADM-04 : durée d'une séance de New York rejouée", () => {
  it("divise 6 h 30 par la vitesse du rejeu", () => {
    expect(replayedSessionSeconds(1000)).toBe(23.4);
    expect(formatDuration(replayedSessionSeconds(1000))).toBe("23 s");
    expect(formatDuration(replayedSessionSeconds(60))).toBe("6 min 30 s");
    expect(formatDuration(replayedSessionSeconds(1))).toBe("6 h 30 min");
    expect(formatDuration(replayedSessionSeconds(130))).toBe("3 min");
  });
});
