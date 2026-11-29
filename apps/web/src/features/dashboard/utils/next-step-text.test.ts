import { describe, expect, it } from "vitest";

import { fakeCommandCenter } from "@/test/fake-command-center";

import { nextStepLineOf, shownSteps } from "./next-step-text";

const STEPS = fakeCommandCenter().nextSteps;

/** Le format français met des espaces insécables (« 11,49 % ») : comparés comme des espaces. */
function plain<T>(value: T): T {
  return JSON.parse(JSON.stringify(value).replace(/[\u00a0\u202f]/g, " ")) as T;
}

describe("Votre prochaine étape (F-DSH-03)", () => {
  it("chaque étape a un titre, une ligne de contexte de vraies données et son écran", () => {
    expect(STEPS.map(nextStepLineOf)).toEqual([
      {
        title: "Reprendre la leçon",
        context: "Lire un prix · leçon 4 sur 12",
        to: "/academy/lessons/lire-un-prix",
      },
      {
        title: "Analyser un instrument",
        context: "La fiche KO, votre plus grande position",
        to: "/markets/KO",
      },
      {
        title: "Explorer la répartition",
        context: "7 positions, 4 classes d'actifs",
        to: "/portfolios",
      },
    ]);
  });

  it("ne garde que les écrans que le rôle peut ouvrir, cinq au plus", () => {
    const lines = shownSteps(STEPS, (path) => !path.startsWith("/academy"));

    expect(lines.map((line) => line.to)).toEqual(["/markets/KO", "/portfolios"]);
  });
});
