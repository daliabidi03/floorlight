import { describe, expect, it } from "vitest";

import {
  axisLabelSpace,
  distinctAxisLabels,
  labelEvery,
  niceRangeTicks,
  niceTicks,
} from "./chart-scale";

describe("graduations des graphiques", () => {
  it("monte de 0 par pas ronds jusqu'au-dessus du maximum", () => {
    expect(niceTicks(64)).toEqual([0, 20, 40, 60, 80]);
    expect(niceTicks(100)).toEqual([0, 25, 50, 75, 100]);
    expect(niceTicks(7)).toEqual([0, 2, 4, 6, 8]);
    expect(niceTicks(1)).toEqual([0, 0.25, 0.5, 0.75, 1]);
  });

  it("garde un axe lisible quand il n'y a rien à montrer", () => {
    expect(niceTicks(0)).toEqual([0, 1]);
  });

  it("n'écrit qu'une date sur deux, ou moins, quand la place manque", () => {
    expect(labelEvery(30, 1320)).toBe(1);
    expect(labelEvery(30, 600)).toBe(3);
    expect(labelEvery(0, 600)).toBe(1);
  });

  it("encadre une plage de valeurs par des graduations rondes, sans partir de 0", () => {
    expect(niceRangeTicks(9881, 12059)).toEqual([9000, 10000, 11000, 12000, 13000]);
    expect(niceRangeTicks(-0.2, 0.35)).toEqual([-0.2, 0, 0.2, 0.4]);
  });

  it("donne de l'air à une courbe plate", () => {
    expect(niceRangeTicks(100, 100)).toEqual([99, 99.5, 100, 100.5, 101]);
  });
});

describe("libellés de l'axe des dates", () => {
  it("ne répète pas un libellé : deux repères d'un même mois n'en font qu'un", () => {
    const days = ["2026-01-02", "2026-01-20", "2026-01-28", "2026-02-10"];

    expect(distinctAxisLabels(days, 1, (day) => day.slice(0, 7))).toEqual([
      { index: 0, label: "2026-01" },
      { index: 3, label: "2026-02" },
    ]);
  });

  it("garde une date sur `every`", () => {
    const days = ["2026-01-02", "2026-02-02", "2026-03-02", "2026-04-02"];

    expect(distinctAxisLabels(days, 2, (day) => day.slice(0, 7)).map((tick) => tick.index)).toEqual(
      [0, 2],
    );
  });
});

describe("axisLabelSpace (lot E)", () => {
  it("laisse assez de place à gauche pour la plus longue étiquette de l'axe", () => {
    // « 18 750,00 » : 9 caractères de 7 px et 8 px d'écart, au-delà des 64 px d'avant
    expect(axisLabelSpace(["18 600,00", "18 750,00"], 8, 64)).toBe(71);
    expect(axisLabelSpace(["4,0 %", "5,0 %"], 8, 64)).toBe(64);
    expect(axisLabelSpace([], 8, 64)).toBe(64);
  });
});
