import { describe, expect, it } from "vitest";

import { NAVIGATION } from "@/app/navigation";

import { stepsFor, TOUR_STEPS } from "./tour-steps";

describe("les étapes de la visite guidée (EXT-13)", () => {
  it("couvrent des écrans qui existent, avec la permission de chacun", () => {
    const screens = new Map(
      NAVIGATION.flatMap((group) => group.screens).map((screen) => [screen.path, screen]),
    );

    for (const step of TOUR_STEPS) {
      expect(screens.has(step.path), step.path).toBe(true);
      expect(step.permission, step.path).toBe(screens.get(step.path)?.permission);
    }
  });

  it("sautent ce que cette personne n'a pas le droit de voir", () => {
    const allowed = stepsFor((permission) => permission === "market:read");

    expect(allowed.map((step) => step.id)).toEqual(["dashboard", "markets", "my-analyses"]);
  });
});
