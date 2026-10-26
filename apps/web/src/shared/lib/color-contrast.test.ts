import { describe, expect, it } from "vitest";

import { contrastRatio, relativeLuminance } from "./color-contrast";

describe("contraste WCAG", () => {
  it("donne 21:1 entre le noir et le blanc", () => {
    expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 5);
  });

  it("donne 1:1 entre deux couleurs identiques", () => {
    expect(contrastRatio("#F2B544", "#f2b544")).toBe(1);
  });

  it("est symétrique", () => {
    expect(contrastRatio("#0A0E14", "#E8EDF4")).toBe(contrastRatio("#E8EDF4", "#0A0E14"));
  });

  it("calcule la luminance d'un gris moyen comme la spécification (#777777 ≈ 0,1845)", () => {
    expect(relativeLuminance("#777777")).toBeCloseTo(0.1845, 4);
  });

  it("refuse une couleur mal écrite", () => {
    expect(() => relativeLuminance("rouge")).toThrow("Couleur invalide");
  });
});
