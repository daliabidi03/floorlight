import { describe, expect, it } from "vitest";

import { NAVIGATION } from "@/app/navigation";

import { stepsFor, TOUR_STEPS } from "./tour-steps";

describe("les étapes de la visite guidée (EXT-13)", () => {
  it("couvrent des écrans du menu, dont elles lisent la permission (source unique, EXT-121)", () => {
    const screens = new Set(
      NAVIGATION.flatMap((group) => group.screens).map((screen) => screen.path),
    );

    for (const step of TOUR_STEPS) {
      expect(screens.has(step.path), step.path).toBe(true);
    }
  });

  it("sautent ce que cette personne n'a pas le droit de voir", () => {
    const allowed = stepsFor((permission) => permission === "market:read");

    // « Mes analyses » demande une permission d'analyse (EXT-121) : sautée ici
    expect(allowed.map((step) => step.id)).toEqual(["dashboard", "markets"]);
  });
});
