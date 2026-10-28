import { describe, expect, it } from "vitest";

import { protectionProblems, protectionRequest } from "./protection-form";

describe("saisie d'une protection", () => {
  it("convertit le stop suiveur de pourcentage en part et garde les prix en texte décimal", () => {
    expect(
      protectionRequest({ stopLossPrice: "95,50", takeProfitPrice: "", trailingPercent: "5" }),
    ).toEqual({
      stopLossPrice: "95.50",
      trailingPercent: "0.05",
    });
    expect(
      protectionRequest({ stopLossPrice: "", takeProfitPrice: "", trailingPercent: "2,5" }),
    ).toEqual({
      trailingPercent: "0.025",
    });
  });

  it("refuse un stop suiveur hors de ses bornes et un objectif sous le stop", () => {
    expect(
      protectionProblems({ stopLossPrice: "", takeProfitPrice: "", trailingPercent: "60" }),
    ).toEqual({
      trailingPercent: "De 0,1 à 50 %.",
    });
    expect(
      protectionProblems({ stopLossPrice: "110", takeProfitPrice: "100", trailingPercent: "" }),
    ).toEqual({
      takeProfitPrice: "Le take-profit doit dépasser le stop-loss.",
    });
  });
});
