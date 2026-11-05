export type GraphicsRenderer = "hardware" | "software" | "none";

/**
 * Moteurs de rendu sans carte graphique : SwiftShader (Chrome), llvmpipe et softpipe (Linux), rendu
 * de base de Windows. Le processeur y fait tout le dessin.
 */
const SOFTWARE_RENDERER_NAMES = /swiftshader|llvmpipe|softpipe|software|basic render/i;

export function isSoftwareRenderer(rendererName: string): boolean {
  return SOFTWARE_RENDERER_NAMES.test(rendererName);
}

function detectRenderer(): GraphicsRenderer {
  if (typeof document === "undefined" || typeof WebGL2RenderingContext === "undefined") {
    return "none";
  }
  const context = document
    .createElement("canvas")
    .getContext("webgl2", { failIfMajorPerformanceCaveat: true });
  if (context === null) {
    return "none";
  }
  const details = context.getExtension("WEBGL_debug_renderer_info");
  const name =
    details === null ? "" : String(context.getParameter(details.UNMASKED_RENDERER_WEBGL));
  context.getExtension("WEBGL_lose_context")?.loseContext();
  return isSoftwareRenderer(name) ? "software" : "hardware";
}

let knownRenderer: GraphicsRenderer | null = null;

/**
 * Qui dessine dans ce navigateur ? Sans carte graphique, le globe et le flou occupent plusieurs
 * cœurs (254 % mesurés sur le tableau de bord, 04/11/2026, ADR-030). `failIfMajorPerformanceCaveat`
 * seul ne suffit pas : Chromium sans carte graphique accepte quand même le contexte. La réponse est
 * gardée : créer un contexte WebGL pour le test bloque le fil principal.
 */
export function graphicsRenderer(): GraphicsRenderer {
  knownRenderer ??= detectRenderer();
  return knownRenderer;
}
