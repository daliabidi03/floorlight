import { describe, expect, it } from "vitest";

import {
  axisLabelSpace,
  distinctAxisLabels,
  labelEvery,
  niceRangeTicks,
  niceTicks,
  placeAxisLabels,
  signedTicks,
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

describe("graduations de part et d'autre de zéro (ADR-104 D8)", () => {
  it("encadre des rendements des deux signes, zéro compris, d'un seul pas rond", () => {
    // Étendue 0,16 sur 4 graduations : pas de 0,05 ; -0,07 → -0,10 ; +0,09 → +0,10
    expect(signedTicks(-0.07, 0.09)).toEqual([-0.1, -0.05, 0, 0.05, 0.1]);
  });

  it("garde zéro en bas quand tout est positif, en haut quand tout est négatif", () => {
    expect(signedTicks(0, 8)).toEqual([0, 2, 4, 6, 8]);
    expect(signedTicks(-8, 0)).toEqual([-8, -6, -4, -2, 0]);
  });

  it("garde un axe lisible quand il n'y a rien à montrer", () => {
    expect(signedTicks(0, 0)).toEqual([0, 1]);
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
    // Graduations en 12 px depuis EXT-241 (partie D) : 9 caractères de 7,5 px, plus l'écart
    expect(axisLabelSpace(["18 600,00", "18 750,00"], 8, 64)).toBe(75.5);
    expect(axisLabelSpace(["4,0 %", "5,0 %"], 8, 64)).toBe(64);
    expect(axisLabelSpace([], 8, 64)).toBe(64);
  });
});

describe("placement des dates sous l'axe (EXT-232)", () => {
  const xOf = (index: number) => index * 10;

  it("centre les dates, et aligne sur le bord droit celle qui en est trop près", () => {
    const placed = placeAxisLabels(
      [
        { index: 0, label: "01/2026" },
        { index: 30, label: "02/2026" },
        { index: 57, label: "03/2026" },
      ],
      xOf,
      590,
      64,
      59,
    );
    expect(placed.map((item) => item.anchor)).toEqual(["middle", "middle", "end"]);
  });

  it("retire une date alignée sur le bord qui chevaucherait la précédente", () => {
    // 04/2026 centrée à 540 finit à 572 ; 09/2026 alignée à 580 commencerait à 516
    const placed = placeAxisLabels(
      [
        { index: 0, label: "11/2025" },
        { index: 54, label: "04/2026" },
        { index: 58, label: "09/2026" },
      ],
      xOf,
      590,
      64,
      59,
    );
    expect(placed.map((item) => item.label)).toEqual(["11/2025", "04/2026"]);
  });

  it("garde la dernière date quand elle a la place", () => {
    const placed = placeAxisLabels(
      [
        { index: 0, label: "A" },
        { index: 59, label: "B" },
      ],
      xOf,
      590,
      64,
      59,
    );
    expect(placed).toEqual([
      { index: 0, label: "A", x: 0, anchor: "middle" },
      { index: 59, label: "B", x: 590, anchor: "end" },
    ]);
  });
});
