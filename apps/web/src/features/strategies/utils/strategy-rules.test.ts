import { describe, expect, it } from "vitest";

import {
  constantUnit,
  draftOf,
  fractionOf,
  operandOf,
  percentTextOf,
  rulesOf,
  startingRules,
} from "./strategy-rules";

describe("règles du constructeur", () => {
  it("lit une protection saisie en %, à la française, et la renvoie en fraction", () => {
    expect(fractionOf("5")).toBe("0.05");
    expect(fractionOf("7,5")).toBe("0.075");
    expect(fractionOf(" ")).toBeNull();
    expect(fractionOf("abc")).toBeUndefined();
    expect(fractionOf("-3")).toBeUndefined();
    expect(percentTextOf("0.075")).toBe("7,5");
    expect(percentTextOf(null)).toBe("");
  });

  it("donne à chaque indicateur ses réglages par défaut", () => {
    expect(operandOf("SMA")).toEqual({ kind: "SMA", period: 20, width: null, value: null });
    expect(operandOf("BOLLINGER_LOWER")).toEqual({
      kind: "BOLLINGER_LOWER",
      period: 20,
      width: 2,
      value: null,
    });
    expect(operandOf("CONSTANT")).toEqual({
      kind: "CONSTANT",
      period: null,
      width: null,
      value: 0,
    });
    expect(operandOf("PRICE")).toEqual({ kind: "PRICE", period: null, width: null, value: null });
  });

  it("écrit un nombre fixe dans l'unité de ce à quoi il est comparé", () => {
    expect(constantUnit("MOMENTUM")).toBe("percent");
    expect(constantUnit("RSI")).toBe("points");
    expect(constantUnit("SMA")).toBe("price");
  });

  it("n'envoie jamais les identifiants de l'écran", () => {
    const rules = startingRules();
    const draft = draftOf(rules);

    expect(draft.entry[0]?.id).toEqual(expect.any(String));
    expect(rulesOf(draft)).toEqual(rules);
  });
});
