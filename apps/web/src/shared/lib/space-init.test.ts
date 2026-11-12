import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { runInThisContext } from "node:vm";

import type { RouteObject } from "react-router";
import { afterEach, describe, expect, it } from "vitest";

import { ROUTES } from "@/app/routes";

/** Le script posé avant le premier affichage (public/space-init.js), exécuté tel quel. */
const SCRIPT = readFileSync(resolve(__dirname, "../../../public/space-init.js"), "utf8");
const SESSION_HINT_KEY = "floorlight.session";

function spaceAt(path: string): string | undefined {
  window.history.replaceState(null, "", path);
  runInThisContext(SCRIPT);
  return document.documentElement.dataset.space;
}

/** Les adresses de l'application connectée, lues dans le routeur (cadre `RequireAuth`). */
function appPaths(): string[] {
  const shell = ROUTES[0]?.children?.find((route: RouteObject) =>
    route.children?.some((child) => child.path === "/dashboard"),
  );
  return (shell?.children ?? [])
    .map((route) => route.path ?? "")
    .filter((path) => path !== "")
    .map((path) => path.replace(/:[^/]+/g, "exemple"));
}

afterEach(() => {
  localStorage.clear();
  window.history.replaceState(null, "", "/");
});

describe("espace posé avant le premier affichage (EXT-88)", () => {
  it("chaque écran de l'application s'ouvre en sombre", () => {
    const paths = appPaths();

    expect(paths.length).toBeGreaterThan(40);
    for (const path of paths) {
      expect({ path, space: spaceAt(path) }).toEqual({ path, space: "app" });
    }
    expect(document.documentElement.dataset.theme).toBe("dark");
  });

  it("les pages publiques, la connexion et une adresse inconnue s'ouvrent en clair", () => {
    for (const path of [
      "/",
      "/discover",
      "/learn",
      "/sources",
      "/about",
      "/login",
      "/register",
      "/page-inconnue",
      "/academyx",
    ]) {
      expect({ path, space: spaceAt(path) }).toEqual({ path, space: "public" });
    }
    expect(document.documentElement.dataset.theme).toBe("light");
  });

  it("les marchés sont publics pour un visiteur, dans l'application pour une session ouverte", () => {
    expect(spaceAt("/markets/KO")).toBe("public");

    localStorage.setItem(SESSION_HINT_KEY, "1");

    expect(spaceAt("/markets/KO")).toBe("app");
    expect(spaceAt("/markets/places")).toBe("app");
    expect(spaceAt("/discover")).toBe("public");
  });
});
