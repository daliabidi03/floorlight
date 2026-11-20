import type { RouteObject } from "react-router";
import { describe, expect, it } from "vitest";

import { isRedirectRoute } from "@/app/moved-routes";
import { ROUTES } from "@/app/routes";

import { adminScreens, clientScreens, PUBLIC_SCREENS } from "../../e2e/audited-screens";

const EXAMPLE_PATHS = {
  portfolioPath: "/portfolios/exemple",
  scenarioRunPath: "/academy/scenarios/runs/exemple",
  gameRunPath: "/game-room/runs/exemple",
  learnerPath: "/academy/learners/exemple",
  competitionPath: "/arena/competitions/exemple",
  stressRunPath: "/stress-testing/results/exemple",
};

function declaredPaths(routes: RouteObject[]): string[] {
  return routes.flatMap((route) => [
    ...(route.index === true ? ["/"] : []),
    // Une redirection vers un écran déplacé n'est pas une page : l'écran est audité à sa place
    ...(route.path === undefined || route.path === "*" || isRedirectRoute(route)
      ? []
      : [route.path]),
    ...declaredPaths(route.children ?? []),
  ]);
}

/** `/markets/:symbol` accepte `/markets/KO`. */
function matcherOf(route: string): RegExp {
  return new RegExp(`^${route.replace(/:[A-Za-z]+/g, "[^/]+")}$`);
}

describe("inventaire de l'audit d'accessibilité", () => {
  it("contient chaque route de l'application", () => {
    const audited = [
      ...PUBLIC_SCREENS,
      ...clientScreens(EXAMPLE_PATHS),
      ...adminScreens(EXAMPLE_PATHS),
    ].map((screen) => new URL(screen.path, "https://floorlight.test").pathname);

    const forgotten = declaredPaths(ROUTES).filter(
      (route) => !audited.some((path) => matcherOf(route).test(path)),
    );

    expect(forgotten).toEqual([]);
  });
});
