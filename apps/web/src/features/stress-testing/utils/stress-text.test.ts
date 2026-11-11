import { describe, expect, it } from "vitest";

import type { BankResultResponse } from "@/shared/lib/api/generated/risk-lab";

import { bankTakeaway, lowestSolvency } from "./stress-text";

const normalized = (text: string) => text.replace(/[\u202f\u00a0]/g, " ");

function bank(overrides: Partial<BankResultResponse>): BankResultResponse {
  return {
    resilienceScore: 62,
    capitalNeed: 0,
    yearsBeforeBreach: null,
    breachYear: null,
    indicators: [],
    ...overrides,
  } as BankResultResponse;
}

describe("à retenir d'une banque", () => {
  it("dit qu'elle tient, avec son score", () => {
    expect(bankTakeaway(bank({}))).toBe(
      "La solvabilité reste au-dessus du minimum : résilience de 62 sur 100.",
    );
  });

  it("dit l'année où le minimum est franchi, la vraie (EXT-70), et ce qu'il faudrait lever", () => {
    expect(
      normalized(bankTakeaway(bank({ yearsBeforeBreach: 2, breachYear: 2026, capitalNeed: 1250 }))),
    ).toBe(
      "La solvabilité passe sous le minimum en 2026 : il faudrait 1 250 MDT de fonds propres.",
    );
  });
});

it("trouve la solvabilité la plus basse, départ compris", () => {
  const indicators = [
    { code: "SOLVENCY_RATIO", label: "", start: 0.14, values: [0.12, 0.09, 0.1], zones: [] },
  ];

  expect(lowestSolvency(bank({ indicators }))).toBe(0.09);
  expect(lowestSolvency(bank({}))).toBeNull();
});
