import { describe, expect, it } from "vitest";

import { passageTitle, sourceLabel } from "./source-label";

describe("source d'une réponse de Dali, en mots de lecteur", () => {
  it.each([
    ["docs/formules.md, fiche F-RSK-01", "Méthodes de calcul de Floorlight"],
    ["docs/decisions/ADR-001-stack.md", "Choix de conception de Floorlight"],
    ["data/raw/ai/README.md", "Fiches des jeux de données"],
    ["Le glossaire", "Le glossaire"],
  ])("%s devient %s", (source, label) => {
    expect(sourceLabel(source)).toBe(label);
  });

  it("retire le code interne d'un titre, et lui seul", () => {
    expect(passageTitle("F-RSK-05 — Ratios de Sharpe et de Sortino")).toBe(
      "Ratios de Sharpe et de Sortino",
    );
    expect(passageTitle("Action")).toBe("Action");
  });
});
