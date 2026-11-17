import { describe, expect, it } from "vitest";

import {
  ANALYST_PERMISSIONS,
  EVERY_PERMISSION,
  INSTRUCTOR_PERMISSIONS,
  TRADER_PERMISSIONS,
} from "@/test/fake-api";

import { canOpen, visibleNavigation } from "./navigation";

/** Les entrées du menu d'un rôle, dans l'ordre de la barre latérale. */
function menuOf(permissions: readonly string[]): string[] {
  const hasPermission = (permission: string) => permissions.includes(permission);
  return visibleNavigation(hasPermission).flatMap((group) =>
    group.screens.map((screen) => screen.path),
  );
}

function opens(permissions: readonly string[], path: string): boolean {
  return canOpen(path, (permission) => permissions.includes(permission));
}

/**
 * La matrice cible des rôles (EXT-121, docs/securite/matrice-roles.md) : chaque rôle voit
 * exactement ces entrées, ni plus ni moins. Le menu, le routeur et les liens entre écrans lisent
 * tous la même source (`navigation.ts`).
 */
describe("Chaque rôle, son menu, ni plus ni moins (EXT-121)", () => {
  it("l'apprenant (TRADER) : la salle, son argent virtuel, le laboratoire et l'apprentissage", () => {
    expect(menuOf(TRADER_PERMISSIONS)).toEqual([
      "/dashboard",
      "/markets",
      "/trade",
      "/portfolios",
      "/transactions",
      "/strategies",
      "/ai-agent",
      "/my-analyses",
      // Portefeuilles modèles et politiques publiés (EXT-145)
      "/structuring",
      "/academy",
      "/game-room",
      "/arena",
      // Stress tests publiés, en lecture seule (EXT-138)
      "/stress-testing/published",
    ]);
  });

  it("le formateur : ni ordre, ni portefeuille, ni jeu ; il suit ses apprenants et ses concours", () => {
    expect(menuOf(INSTRUCTOR_PERMISSIONS)).toEqual([
      "/dashboard",
      "/markets",
      "/structuring",
      "/academy",
      "/arena",
      "/academy/learners",
      "/stress-testing/published",
      "/admin/learning-content",
      "/admin/market-scenarios",
    ]);
  });

  it("l'analyste : marchés, laboratoire, Académie, stress testing (scénarios et seuils lus) et actuariat", () => {
    expect(menuOf(ANALYST_PERMISSIONS)).toEqual([
      "/dashboard",
      "/markets",
      "/strategies",
      "/ai-agent",
      "/my-analyses",
      "/structuring",
      "/academy",
      "/stress-testing",
      "/stress-testing/published",
      "/stress-testing/scenarios-and-thresholds",
      "/actuarial",
    ]);
  });

  it("l'administrateur voit chaque écran du menu", () => {
    const everyScreen = visibleNavigation(() => true).flatMap((group) =>
      group.screens.map((screen) => screen.path),
    );
    expect(menuOf(EVERY_PERMISSION)).toEqual(everyScreen);
  });

  it("une adresse tapée suit la même règle que le menu, paramètres compris", () => {
    expect(opens(TRADER_PERMISSIONS, "/game-room/runs/42")).toBe(true);
    expect(opens(INSTRUCTOR_PERMISSIONS, "/game-room/runs/42")).toBe(false);
    expect(opens(INSTRUCTOR_PERMISSIONS, "/arena/competitions/7")).toBe(true);
    expect(opens(ANALYST_PERMISSIONS, "/arena")).toBe(false);
    expect(opens(TRADER_PERMISSIONS, "/stress-testing")).toBe(false);
    expect(opens(ANALYST_PERMISSIONS, "/trade?symbol=AAPL")).toBe(false);
    expect(opens(INSTRUCTOR_PERMISSIONS, "/my-analyses")).toBe(false);
    // Une page publique n'est pas un écran de l'application : elle reste ouverte
    expect(opens([], "/discover")).toBe(true);
  });
});
