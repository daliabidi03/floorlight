import { graphicsRenderer } from "@/shared/lib/graphics-renderer";

/** Le globe demande une vraie carte graphique : sans elle, la carte 2D, légère, prend le relais. */
export function canRenderGlobe(): boolean {
  return graphicsRenderer() === "hardware";
}
