import type { RouteObject } from "react-router";
import { describe, expect, it } from "vitest";

import { ARCHIVE_IMAGES, PAGE_IMAGES, pageImageOf } from "@/shared/lib/archive-images";
import { PAGE_PURPOSES, purposeOf } from "@/shared/lib/page-purposes";

import { isRedirectRoute } from "./moved-routes";
import { ROUTES } from "./routes";

/** Toutes les adresses déclarées par le routeur, page introuvable et redirections exceptées. */
function routePaths(routes: RouteObject[]): string[] {
  return routes.flatMap((route) => [
    ...(route.index === true ? ["/"] : []),
    ...(route.path !== undefined && route.path !== "*" && !isRedirectRoute(route)
      ? [route.path]
      : []),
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

  it("chaque objectif tient en une ligne de 12 mots au plus (EXT-61, EXT-87)", () => {
    const wordsOf = (text: string) => text.split(/\s+/).filter((word) => /\p{L}/u.test(word));
    const tooLong = Object.entries(PAGE_PURPOSES).filter(
      ([, purpose]) => purpose.length > 90 || wordsOf(purpose).length > 12,
    );

    expect(tooLong).toEqual([]);
  });

  it("chaque route a sa petite image réelle, créditée (EXT-64)", () => {
    const missing = routePaths(ROUTES).filter((path) => pageImageOf(sampleOf(path)) === null);

    expect(missing).toEqual([]);
    expect(new Set(Object.keys(PAGE_IMAGES))).toEqual(new Set(Object.keys(PAGE_PURPOSES)));
    for (const image of Object.values(ARCHIVE_IMAGES)) {
      expect(image.sourceUrl).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
    }
  });

  it("une adresse fixe passe avant une adresse à paramètre, une adresse inconnue n'a rien", () => {
    expect(purposeOf("/markets/places")).toBe(PAGE_PURPOSES["/markets/places"]);
    expect(purposeOf("/markets/KO")).toBe(PAGE_PURPOSES["/markets/:symbol"]);
    expect(purposeOf("/nulle-part")).toBeNull();
  });
});
