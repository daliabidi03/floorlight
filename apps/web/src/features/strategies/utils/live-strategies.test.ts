import { describe, expect, it } from "vitest";

import type { LiveGapResponse } from "@/shared/lib/api/generated/core-api";

import { actionLabel, gapSentence } from "./live-strategies";

const GAP: LiveGapResponse = {
  lastDay: "2026-11-03",
  liveValue: "1049",
  backtestValue: "1060",
  liveReturn: 0.049,
  backtestReturn: 0.06,
  gap: -0.011,
  backtestTradeCount: 1,
};

describe("stratégies en direct (EXT-16)", () => {
  it("dit de combien la marche réelle s'écarte du backtest", () => {
    const sentence = gapSentence(GAP).replace(/[\u00a0\u202f]/g, " ");

    expect(sentence).toContain("de moins que le backtest de la même période");
    expect(sentence).toContain("1,1");
    expect(sentence).not.toMatch(/[-\u2212]1,1/);
  });

  it("le dit dans l'autre sens, et quand il n'y a aucun écart", () => {
    expect(gapSentence({ ...GAP, gap: 0.02 })).toContain("de mieux que le backtest");
    expect(gapSentence({ ...GAP, gap: 0 })).toContain("suit exactement");
  });

  it("nomme chaque décision", () => {
    expect(actionLabel("BUY")).toBe("Achat");
    expect(actionLabel("SELL")).toBe("Vente");
    expect(actionLabel("HOLD")).toBe("Rien");
  });
});
