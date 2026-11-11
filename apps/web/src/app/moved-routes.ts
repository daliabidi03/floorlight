import type { RouteObject } from "react-router";

/** Les écrans qui ont changé d'adresse : un ancien lien mène toujours au bon écran. */
export const MOVED_SCREENS: Record<string, string> = {
  // Dans la section Stress testing depuis le 11/11/2026 (EXT-71)
  "/admin/stress-scenarios": "/stress-testing/scenarios-and-thresholds",
};

/** Une ancienne adresse qui redirige vers un écran déplacé : pas une page à auditer ni à décrire. */
export function isRedirectRoute(route: RouteObject): boolean {
  const handle: unknown = route.handle;
  return typeof handle === "object" && handle !== null && "movedTo" in handle;
}
