import { describe, expect, it } from "vitest";

import { contributionBars, pointsText, referenceBank, shareOfFallText } from "./stress-questions";

const PANEL = [
  { code: "A", name: "A", solvencyPoints: -8.4 },
  { code: "B", name: "B", solvencyPoints: -2.1 },
  { code: "C", name: "C", solvencyPoints: -4.8 },
];

describe("Questions d'un stress test", () => {
  it("dit en clair la part de la baisse qu'explique un choc (EXT-170)", () => {
    expect(shareOfFallText(42.3)).toBe("42\u00a0% de la baisse");
    expect(shareOfFallText(null)).toBeNull();
    const [bar] = contributionBars([{ code: "RATE", label: "Taux", points: -2, shareOfFall: 75 }]);
    expect(bar?.valueText).toMatch(/^-2,0\spts · 75\u00a0% de la baisse$/);
  });

  it("écrit des points déjà calculés, avec leur signe", () => {
    expect(pointsText(-3.82)).toMatch(/^-3,8\spts$/);
    expect(pointsText(1.54)).toMatch(/^\+1,5\spts$/);
  });

  it("garde le sens de chaque part pour les barres", () => {
    const [bar] = contributionBars([{ code: "RATE", label: "Taux", points: -2 }]);

    expect(bar).toMatchObject({ key: "RATE", label: "Taux", value: -2 });
    // Un écart affiché « 0,0 pt » ne dessine aucune barre, même à côté d'écarts aussi petits
    const tiny = contributionBars([
      { code: "CAPITAL", label: "Fonds propres", points: -0.04 },
      { code: "RATE", label: "Taux", points: 0.03 },
    ]);
    expect(tiny.map((item) => item.value)).toEqual([-0, 0]);
  });

  it("compare une banque à la moins touchée du panel", () => {
    expect(referenceBank(PANEL, "A")?.code).toBe("B");
  });

  it("compare la moins touchée à la plus touchée", () => {
    expect(referenceBank(PANEL, "B")?.code).toBe("A");
  });

  it("ne trouve personne dans un panel vide", () => {
    expect(referenceBank([], "A")).toBeNull();
  });
});
