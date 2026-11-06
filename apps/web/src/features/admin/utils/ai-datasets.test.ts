import { describe, expect, it } from "vitest";

import type { AiDatasetResponse } from "@/shared/lib/api/generated/ai-service";

import { datasetContents, datasetsSummary, shortFingerprint } from "./ai-datasets";

const normalized = (text: string | null) => text?.replace(/[\u202f\u00a0]/g, " ");

function dataset(overrides: Partial<AiDatasetResponse>): AiDatasetResponse {
  return {
    rows: null,
    rowsUnit: null,
    firstDay: null,
    lastDay: null,
    state: "READY",
    ...overrides,
  } as AiDatasetResponse;
}

describe("contenu d'un jeu de données", () => {
  it("donne les lignes et la période", () => {
    const history = dataset({
      rows: 2500,
      rowsUnit: "séances",
      firstDay: "2021-01-04",
      lastDay: "2026-10-30",
    });

    expect(normalized(datasetContents(history))).toBe("2 500 séances, du 04/01/2021 au 30/10/2026");
  });

  it("se passe de période quand les lignes n'ont pas de date", () => {
    expect(normalized(datasetContents(dataset({ rows: 4836, rowsUnit: "phrases" })))).toBe(
      "4 836 phrases",
    );
  });

  it("ne dit rien pour des poids de modèle", () => {
    expect(datasetContents(dataset({}))).toBeNull();
  });
});

describe("résumé des jeux de données", () => {
  it("compte ce qui demande une vérification", () => {
    const datasets = [
      dataset({ state: "TO_CHECK" }),
      dataset({ state: "UNAVAILABLE" }),
      dataset({ state: "READY" }),
    ];

    expect(datasetsSummary(datasets)).toBe("2 jeux à vérifier sur 3.");
    expect(datasetsSummary(datasets.slice(0, 1))).toBe("1 jeu à vérifier sur 1.");
  });

  it("rassure quand rien ne bloque", () => {
    expect(datasetsSummary([dataset({}), dataset({ state: "EXCLUDED" })])).toBe(
      "Les 2 jeux sont prêts ou écartés par décision.",
    );
  });
});

it("raccourcit une empreinte à 12 caractères", () => {
  expect(shortFingerprint("0bc2ac10dda6929bcb1f77ccc43c")).toBe("0bc2ac10dda6");
});
