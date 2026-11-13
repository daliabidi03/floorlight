import { describe, expect, it } from "vitest";

import {
  atomDelay,
  litRowCount,
  countEasing,
  pageProgress,
  stageProgress,
  viewProgress,
  wordmarkFontSize,
  wordOffsets,
  withFrenchSpacing,
  wordsOf,
} from "./choreography";

describe("chorégraphie de l'accueil (ADR-063)", () => {
  it("un étage de 300 svh sur un écran de 800 px a 1 600 px de course", () => {
    // Étage de 2 400 px : son haut passe de 0 à −1 600 px pendant que l'intérieur reste épinglé
    expect(stageProgress(200, 2400, 800)).toBe(0);
    expect(stageProgress(0, 2400, 800)).toBe(0);
    expect(stageProgress(-400, 2400, 800)).toBe(0.25);
    expect(stageProgress(-1600, 2400, 800)).toBe(1);
    expect(stageProgress(-2000, 2400, 800)).toBe(1);
  });

  it("un étage sans course (mouvement réduit) vaut 0 avant d'arriver en haut, 1 ensuite", () => {
    expect(stageProgress(10, 800, 800)).toBe(0);
    expect(stageProgress(0, 600, 800)).toBe(1);
  });

  it("la barre de progression suit toute la page", () => {
    expect(pageProgress(0, 5000, 1000)).toBe(0);
    expect(pageProgress(2000, 5000, 1000)).toBe(0.5);
    expect(pageProgress(4000, 5000, 1000)).toBe(1);
    expect(pageProgress(0, 800, 1000)).toBe(1);
  });

  it("le passage d'un élément dans l'écran va de 0 (il entre en bas) à 1 (il sort en haut)", () => {
    // Écran de 800 px, élément de 200 px
    expect(viewProgress(900, 200, 800)).toBe(0);
    expect(viewProgress(800, 200, 800)).toBe(0);
    expect(viewProgress(300, 200, 800)).toBe(0.5);
    expect(viewProgress(-200, 200, 800)).toBe(1);
    expect(viewProgress(-500, 200, 800)).toBe(1);
  });

  it("un chiffre compte vite, puis ralentit jusqu'à sa valeur exacte", () => {
    expect(countEasing(0)).toBe(0);
    expect(countEasing(0.5)).toBe(0.875);
    expect(countEasing(1)).toBe(1);
    expect(countEasing(2)).toBe(1);
  });

  it("les quatre lignes s'allument une à une avec floor(p × 4), la première dès l'arrivée", () => {
    expect(litRowCount(0)).toBe(1);
    expect(litRowCount(0.24)).toBe(1);
    expect(litRowCount(0.25)).toBe(2);
    expect(litRowCount(0.5)).toBe(3);
    expect(litRowCount(0.75)).toBe(4);
    expect(litRowCount(1)).toBe(4);
    expect(litRowCount(-1)).toBe(1);
  });

  it("le mot-logo prend sa taille de son nombre de caractères", () => {
    // FLOORLIGHT : 10 caractères × 0,6 em = 6 em pour 88 vw
    expect(wordmarkFontSize("FLOORLIGHT")).toBe(
      "min(clamp(3.5rem, 34vw, 20rem), calc(88vw / 6.00))",
    );
    expect(wordmarkFontSize("ORRIS")).toBe("min(clamp(3.5rem, 34vw, 20rem), calc(88vw / 3.00))");
  });

  it("chaque voisin attend 40 à 90 ms de plus que le précédent", () => {
    expect(atomDelay(0)).toBe(0);
    expect(atomDelay(3)).toBe(120);
    expect(atomDelay(2, 90)).toBe(180);
    expect(atomDelay(2, 200)).toBe(180);
    expect(atomDelay(2, 10)).toBe(80);
  });

  it("découpe un texte en mots, sans mot vide", () => {
    expect(wordsOf("  Quatre marchés,\nune seule salle. ")).toEqual([
      "Quatre",
      "marchés,",
      "une",
      "seule",
      "salle.",
    ]);
  });

  it("les mots d'un morceau en italique continuent le décalage du morceau précédent", () => {
    expect(wordOffsets(["Quatre marchés,", "une seule salle."])).toEqual([0, 2]);
    expect(wordOffsets(["Comprendre", "", "les marchés"])).toEqual([0, 1, 1]);
  });

  it("la ponctuation haute ne part jamais seule à la ligne", () => {
    expect(withFrenchSpacing("Est-ce gratuit ? Oui : 0 €")).toBe(
      "Est-ce gratuit\u00a0? Oui\u00a0: 0 €",
    );
    expect(wordsOf("un marché : de l'argent")).toEqual(["un", "marché\u00a0:", "de", "l'argent"]);
  });
});
