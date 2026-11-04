/**
 * Le navigateur peut-il dessiner la planète en 3D sans peiner ? `failIfMajorPerformanceCaveat`
 * refuse un rendu logiciel (pas de carte graphique) : la carte 2D, légère, prend alors le relais.
 */
export function canRenderGlobe(): boolean {
  if (typeof document === "undefined" || typeof WebGL2RenderingContext === "undefined") {
    return false;
  }
  const context = document
    .createElement("canvas")
    .getContext("webgl2", { failIfMajorPerformanceCaveat: true });
  if (context === null) {
    return false;
  }
  context.getExtension("WEBGL_lose_context")?.loseContext();
  return true;
}
