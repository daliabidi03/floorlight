import { describe, expect, it } from "vitest";

import type { StrategyTemplateResponse } from "@/shared/lib/api/generated/market-engine";

import { drawdownColumns, isTunable, returnColumns, settingsText } from "./robustness";

const TEMPLATES = [
  { id: "buy-and-hold", parameters: [] },
  { id: "momentum", parameters: [{ name: "period" }] },
] as unknown as StrategyTemplateResponse[];

describe("robustesse d'une stratégie", () => {
  it("ne propose un réglage qu'aux stratégies qui en ont", () => {
    expect(isTunable("momentum", TEMPLATES)).toBe(true);
    expect(isTunable("buy-and-hold", TEMPLATES)).toBe(false);
    expect(isTunable(null, TEMPLATES)).toBe(false);
  });

  it("écrit les réglages d'un essai", () => {
    expect(settingsText({ fast: 5, slow: 20 }, { fast: "Moyenne courte" })).toBe(
      "Moyenne courte 5, slow 20",
    );
  });

  it("garde le signe des rendements, pas celui des baisses", () => {
    const [gain] = returnColumns([{ low: 0.05, high: 0.1, share: 0.5 }]);
    const [loss] = drawdownColumns([{ low: 0.05, high: 0.1, share: 0.5 }]);

    expect(gain?.axisLabel).toMatch(/^\+5/);
    expect(loss?.axisLabel).toMatch(/^5/);
    expect(gain?.value).toBe(50);
  });
});
