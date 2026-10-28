import { describe, expect, it } from "vitest";

import {
  enteredLimits,
  enteredUnit,
  formatParameter,
  fromEntered,
  toEntered,
} from "./model-parameters";

/** Intl fr-FR sépare par des espaces insécables : on les compare à des espaces simples. */
function normalizeSpaces(text: string): string {
  return text.replace(/[\u00a0\u202f]/g, " ");
}

describe("conversion entre le moteur et la saisie", () => {
  it("les volatilités et dérives se saisissent en pourcentage, sans reste binaire", () => {
    expect(toEntered("volatility", 0.19)).toBe(19);
    expect(toEntered("drift", 0.07)).toBe(7);
    expect(fromEntered("volatility", 25)).toBe(0.25);
    expect(fromEntered("jumpMean", -4)).toBe(-0.04);
  });

  it("les volatilités de la courbe se saisissent en points de taux", () => {
    expect(toEntered("levelVolatility", 0.008)).toBe(0.8);
    expect(fromEntered("levelVolatility", 1.2)).toBe(0.012);
  });

  it("les fréquences et les prix se saisissent tels quels", () => {
    expect(toEntered("jumpIntensity", 0.5)).toBe(0.5);
    expect(fromEntered("longTermPrice", 100.15)).toBe(100.15);
  });

  it("les bornes suivent l'unité saisie", () => {
    expect(enteredLimits({ name: "volatility", minimum: 0.01, maximum: 2 })).toEqual({
      minimum: 1,
      maximum: 200,
    });
  });
});

describe("affichage", () => {
  it("donne chaque valeur dans son unité", () => {
    expect(normalizeSpaces(formatParameter("volatility", 0.19, "USD"))).toBe("19,00 %");
    expect(normalizeSpaces(formatParameter("jumpMean", -0.04, "USD"))).toBe("-4,00 %");
    expect(normalizeSpaces(formatParameter("levelVolatility", 0.008, "USD"))).toBe("0,80 pt");
    expect(normalizeSpaces(formatParameter("meanReversion", 1, "USD"))).toBe("1,00 par an");
    expect(normalizeSpaces(formatParameter("longTermPrice", 100.15, "USD"))).toBe("100,15 USD");
  });

  it("nomme l'unité à côté du champ", () => {
    expect(enteredUnit("drift", "USD")).toBe("%");
    expect(enteredUnit("slopeVolatility", "USD")).toBe("points");
    expect(enteredUnit("longTermPrice", "EUR")).toBe("EUR");
    expect(enteredUnit("jumpIntensity", "EUR")).toBe("par an");
  });
});
