import { describe, expect, it } from "vitest";

import { labelEvery, niceRangeTicks, niceTicks } from "./chart-scale";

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
