import type { RouteObject } from "react-router";
import { describe, expect, it } from "vitest";

import { PAGE_PURPOSES, purposeOf } from "@/shared/lib/page-purposes";

import { ROUTES } from "./routes";

/** Toutes les adresses déclarées par le routeur, page introuvable exceptée. */
function routePaths(routes: RouteObject[]): string[] {
  return routes.flatMap((route) => [
    ...(route.index === true ? ["/"] : []),
    ...(route.path !== undefined && route.path !== "*" ? [route.path] : []),
    ...routePaths(route.children ?? []),
  ]);
}

/** Une adresse réelle pour un motif : « /markets/:symbol » → « /markets/exemple ». */
function sampleOf(pattern: string): string {
  return pattern.replace(/:[^/]+/g, "exemple");
}

describe("« À quoi sert cette page » (EXT-62)", () => {
  it("chaque route du routeur a son objectif", () => {
    const missing = routePaths(ROUTES).filter((path) => purposeOf(sampleOf(path)) === null);

    expect(missing).toEqual([]);
  });

  it("chaque objectif est une phrase courte, sans pavé (EXT-61)", () => {
    const tooLong = Object.entries(PAGE_PURPOSES).filter(([, purpose]) => purpose.length > 90);

    expect(tooLong).toEqual([]);
  });

  it("une adresse fixe passe avant une adresse à paramètre, une adresse inconnue n'a rien", () => {
    expect(purposeOf("/markets/places")).toBe(PAGE_PURPOSES["/markets/places"]);
    expect(purposeOf("/markets/KO")).toBe(PAGE_PURPOSES["/markets/:symbol"]);
    expect(purposeOf("/nulle-part")).toBeNull();
  });
});
