import { describe, expect, it } from "vitest";

import { screenLocation } from "./screen-location";

const OPENS_EVERYTHING = () => true;

describe("emplacement de la barre du haut (EXT-236-R2, ADR-105 D2)", () => {
  it("dit la rubrique puis la page d'un écran de la barre latérale", () => {
    expect(screenLocation("/strategies", OPENS_EVERYTHING)).toEqual([
      { label: "Intelligence Lab" },
      { label: "Stratégies" },
    ]);
    expect(screenLocation("/stress-testing/scenarios-and-thresholds", OPENS_EVERYTHING)).toEqual([
      { label: "Risk & Quant Lab" },
      { label: "Scénarios et seuils" },
    ]);
  });

  it("passe par la page parente d'une fiche, en lien si on peut l'ouvrir", () => {
    expect(screenLocation("/markets/KO", OPENS_EVERYTHING)).toEqual([
      { label: "Salle de marché" },
      { label: "Marchés", to: "/markets" },
      { label: "Fiche actif" },
    ]);
    expect(screenLocation("/stress-testing/results/42", () => false)).toEqual([
      { label: "Risk & Quant Lab" },
      { label: "Stress testing" },
      { label: "Résultats du stress test" },
    ]);
  });

  it("préfère l'écran le plus précis quand deux adresses conviennent", () => {
    expect(screenLocation("/markets/places", OPENS_EVERYTHING).at(-1)).toEqual({
      label: "Places du monde",
    });
  });

  it("garde le seul nom d'un écran hors rubrique, et rien pour une adresse inconnue", () => {
    expect(screenLocation("/profile", OPENS_EVERYTHING)).toEqual([{ label: "Profil" }]);
    expect(screenLocation("/une-adresse-inconnue", OPENS_EVERYTHING)).toEqual([]);
  });
});
