import { describe, expect, it } from "vitest";

import { DEFAULT_SETTINGS, withMoneyness, withStrategy } from "./option-settings";

const STEP = 0.01;

describe("réglages du laboratoire des options", () => {
  it("changer de stratégie reprend ses prix d'exercice par défaut", () => {
    const spread = withStrategy(DEFAULT_SETTINGS, {
      kind: "BULL_CALL_SPREAD",
      name: "Spread haussier (calls)",
      summary: "",
      defaultMoneyness: [1, 1.1],
    });
    expect(spread.strategy).toBe("BULL_CALL_SPREAD");
    expect(spread.moneyness).toEqual([1, 1.1]);
    expect(spread.symbol).toBe(DEFAULT_SETTINGS.symbol);
  });

  it("garde le prix d'exercice bas sous le haut", () => {
    const spread = { ...DEFAULT_SETTINGS, moneyness: [1, 1.1] };
    expect(withMoneyness(spread, 0, 1.2, STEP).moneyness).toEqual([1.09, 1.1]);
    expect(withMoneyness(spread, 1, 0.9, STEP).moneyness).toEqual([1, 1.01]);
    expect(withMoneyness(spread, 0, 0.95, STEP).moneyness).toEqual([0.95, 1.1]);
  });
});
