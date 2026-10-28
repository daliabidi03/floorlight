import { describe, expect, it } from "vitest";

import { fakeRisk } from "@/test/fake-portfolios";

import {
  correlationMatrix,
  strongestPair,
  summarizeCorrelations,
  summarizeRisk,
  varTitle,
} from "./risk";

/** Espaces insécables de l'affichage fr-FR → espaces simples, pour comparer le texte. */
function normalizeSpaces(text: string): string {
  return text.replace(/[\u00a0\u202f]/g, " ");
}

const PAIRS = [
  { first: "KO", second: "AAPL", coefficient: 0.35 },
  { first: "KO", second: "UST-2031", coefficient: -0.62 },
  { first: "AAPL", second: "UST-2031", coefficient: null },
];

describe("indicateurs de risque à l'écran (RSK-02, UI-08)", () => {
  it("écrit toujours le niveau de confiance et l'horizon de la VaR", () => {
    expect(normalizeSpaces(varTitle({ confidence: 0.95, horizonDays: 1 }))).toBe(
      "VaR 95 % à 1 jour",
    );
    expect(normalizeSpaces(varTitle({ confidence: 0.99, horizonDays: 10 }))).toBe(
      "VaR 99 % à 10 jours",
    );
  });

  it("reconstruit la matrice symétrique des corrélations", () => {
    expect(correlationMatrix(["KO", "AAPL", "UST-2031"], PAIRS)).toEqual([
      [1, 0.35, -0.62],
      [0.35, 1, null],
      [-0.62, null, 1],
    ]);
  });

  it("retient la paire la plus liée, dans un sens ou dans l'autre", () => {
    expect(strongestPair(PAIRS)).toEqual(PAIRS[1]);
    expect(strongestPair([{ first: "A", second: "B", coefficient: null }])).toBeNull();
  });

  it("dit la VaR historique en séances et la pire baisse", () => {
    expect(normalizeSpaces(summarizeRisk(fakeRisk(), "USD"))).toBe(
      "avec la composition d'aujourd'hui, 19 séances sur 20 de la période auraient perdu moins de 152,34 USD (1,52 % du portefeuille) ; la pire baisse depuis un sommet aurait été de 11,2 %.",
    );
  });

  it("ne dit pas « liés » pour une corrélation faible", () => {
    expect(
      normalizeSpaces(
        summarizeCorrelations([{ first: "EURUSD", second: "KO", coefficient: -0.04 }]) ?? "",
      ),
    ).toBe(
      "vos positions sont presque sans lien entre elles (au plus −0,04, entre EURUSD et KO) : leurs risques se compensent en partie, c'est l'effet de la diversification.",
    );
    expect(normalizeSpaces(summarizeCorrelations(PAIRS) ?? "")).toBe(
      "les plus liés : KO et UST-2031 (−0,62) ; ils bougent souvent en sens contraire, leurs risques se compensent.",
    );
    expect(summarizeCorrelations([])).toBeNull();
  });
});
