import { describe, expect, it } from "vitest";

import { mergedResults, ownerText, resultKey } from "./admin-results";

const RESULT = {
  id: "r1",
  kindLabel: "Backtest",
  name: "KO",
  ownerId: "u1",
  createdAt: "2026-11-05T10:00:00Z",
};

describe("Résultats de la plateforme (ADM-08)", () => {
  it("réunit les trois services, du plus récent au plus ancien", () => {
    const merged = mergedResults([
      { module: "Marché", results: [RESULT] },
      {
        module: "Risk Lab",
        results: [{ ...RESULT, id: "r2", createdAt: "2026-11-06T10:00:00Z" }],
      },
      { module: "Intelligence artificielle", results: [] },
    ]);

    expect(merged.map((row) => row.module)).toEqual(["Risk Lab", "Marché"]);
  });

  it("garde une clé unique même si deux services partagent un identifiant", () => {
    const [first, second] = mergedResults([
      { module: "Marché", results: [RESULT] },
      { module: "Risk Lab", results: [RESULT] },
    ]);

    expect(first && resultKey(first)).not.toBe(second && resultKey(second));
  });

  it("dit quand l'auteur n'est plus connu", () => {
    const row = { ...RESULT, module: "Marché" as const };

    expect(ownerText({ ...row, ownerName: "Trader" })).toBe("Trader");
    expect(ownerText({ ...row, ownerName: null })).toBe("Compte supprimé ou inconnu");
  });
});
