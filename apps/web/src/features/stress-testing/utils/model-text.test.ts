import { expect, it } from "vitest";

import type { TargetComparisonResponse } from "@/shared/lib/api/generated/risk-lab";

import { comparisonSentence } from "./model-text";

function target(family: string, label: string, beatsReference: boolean) {
  return {
    scores: [{ family, label, rmse: 1, mae: 1, r2: 0 }],
    beatsReference,
  } as TargetComparisonResponse;
}

it("dit quel modèle bat la référence", () => {
  expect(comparisonSentence(target("RANDOM_FOREST", "Forêt aléatoire", true))).toBe(
    "Meilleur modèle : forêt aléatoire, et il bat la référence.",
  );
});

it("dit franchement quand aucun modèle ne bat la référence", () => {
  expect(comparisonSentence(target("NAIVE", "Référence", false))).toBe(
    "Aucun modèle ne bat la référence : appris sans avoir vu de crise, aucun ne l'a prévue.",
  );
});

it("ne dit rien sans mesure", () => {
  expect(comparisonSentence({ scores: [] } as unknown as TargetComparisonResponse)).toBe("");
});
