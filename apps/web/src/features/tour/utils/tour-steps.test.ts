import { describe, expect, it } from "vitest";

import { NAVIGATION } from "@/app/navigation";

import {
  ANALYST_PERMISSIONS,
  EVERY_PERMISSION,
  INSTRUCTOR_PERMISSIONS,
  TRADER_PERMISSIONS,
} from "@/test/fake-api";

import { roleStepsFor, stepsFor, TOUR_STEPS } from "./tour-steps";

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

  it("donnent à chaque rôle son parcours de 4 à 5 étapes, toutes ouvertes à ce rôle (EXT-125)", () => {
    const has = (permissions: readonly string[]) => (permission: string) =>
      permissions.includes(permission);

    expect(roleStepsFor("TRADER", has(TRADER_PERMISSIONS)).map((step) => step.id)).toEqual([
      "dashboard",
      "markets",
      "trade",
      "portfolios",
      "academy",
    ]);
    expect(roleStepsFor("INSTRUCTOR", has(INSTRUCTOR_PERMISSIONS)).map((step) => step.id)).toEqual([
      "dashboard",
      "academy",
      "learners",
      "learning-content",
      "arena",
    ]);
    expect(roleStepsFor("ANALYST", has(ANALYST_PERMISSIONS)).map((step) => step.id)).toEqual([
      "dashboard",
      "markets",
      "stress-testing",
      "actuarial",
      "my-analyses",
    ]);
    expect(roleStepsFor("ADMIN", has(EVERY_PERMISSION))).toHaveLength(4);
  });
});
