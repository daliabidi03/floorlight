import { describe, expect, it } from "vitest";

import type { VariableLinkResponse } from "@/shared/lib/api/generated/risk-lab";

import { linkGraphLayout, linkKey, linkQualityText, linkTitle } from "./variable-links";

function link(
  source: VariableLinkResponse["source"],
  target: VariableLinkResponse["target"],
  lag = 0,
): VariableLinkResponse {
  return {
    source,
    sourceLabel: source,
    target,
    targetLabel: target,
    form: "CHANGE_TO_FLOW",
    lag,
    coefficient: 0.116,
    tValue: 5.41,
    rSquared: 0.65,
    observations: 25,
    firstYear: 1996,
    lastYear: 2020,
    country: "Tunisie",
    dataSource: "Banque mondiale",
    isRetained: true,
    reading: "",
  };
}

describe("le graphe des liens entre variables (EXT-168)", () => {
  it("range les causes à gauche, les conséquences à droite, le reste au milieu", () => {
    const layout = linkGraphLayout([
      link("TOURISM", "GDP_GROWTH"),
      link("GDP_GROWTH", "UNEMPLOYMENT"),
      link("OIL_PRICE", "INFLATION"),
      link("INFLATION", "POLICY_RATE"),
    ]);

    const columns = Object.fromEntries(layout.nodes.map((node) => [node.variable, node.column]));
    expect(columns).toEqual({
      TOURISM: 0,
      GDP_GROWTH: 1,
      UNEMPLOYMENT: 2,
      OIL_PRICE: 0,
      INFLATION: 1,
      POLICY_RATE: 2,
    });
    expect(layout.rows).toBe(2);
    expect(layout.columns).toBe(3);
  });

  it("dit la qualité et le retard d'une relation", () => {
    expect(linkQualityText(link("TOURISM", "GDP_GROWTH"))).toBe(
      "t = 5,41 · R² = 0,65 · 25 ans (1996 à 2020), Tunisie",
    );
    expect(linkTitle(link("EXCHANGE_RATE", "GDP_GROWTH", 1))).toBe(
      "EXCHANGE_RATE → GDP_GROWTH, un an après",
    );
    expect(linkKey(link("EXCHANGE_RATE", "GDP_GROWTH", 1))).not.toBe(
      linkKey(link("EXCHANGE_RATE", "GDP_GROWTH")),
    );
  });
});
