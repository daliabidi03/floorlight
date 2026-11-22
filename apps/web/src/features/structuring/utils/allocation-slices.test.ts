import { describe, expect, it } from "vitest";

import { allocationSlices, MAX_SLICES, totalWeight } from "./allocation-slices";

const line = (key: string, weight: number) => ({ key, label: key, weight });

describe("parts de la répartition d'un modèle (EXT-235)", () => {
  it("garde toutes les lignes quand elles tiennent, de la plus grande à la plus petite", () => {
    const slices = allocationSlices([line("B", 0.4), line("A", 0.6)]);
    expect(slices.map((slice) => slice.key)).toEqual(["A", "B"]);
    expect(totalWeight(slices)).toBeCloseTo(1, 10);
  });

  it("réunit le reste dans « Autres », et la somme des parts fait toujours 100 %", () => {
    const lines = [0.3, 0.2, 0.15, 0.1, 0.08, 0.07, 0.05, 0.05].map((weight, index) =>
      line(`L${String(index)}`, weight),
    );
    const slices = allocationSlices(lines);
    expect(slices).toHaveLength(MAX_SLICES);
    expect(slices.at(-1)?.label).toBe("Autres (3 lignes)");
    expect(slices.at(-1)?.weight).toBeCloseTo(0.17, 10);
    expect(totalWeight(slices)).toBeCloseTo(1, 10);
  });

  it("ne crée pas de part pour un modèle sans ligne", () => {
    expect(allocationSlices([])).toEqual([]);
    expect(totalWeight([])).toBe(0);
  });
});
