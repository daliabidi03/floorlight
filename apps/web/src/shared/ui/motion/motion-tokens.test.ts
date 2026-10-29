import { describe, expect, it } from "vitest";

import tokensCss from "@/styles/tokens.css?raw";

import { DURATION, EASE, REDUCED_FADE, STAGGER_STEP } from "./motion-tokens";

/** Valeur d'un token CSS de :root, commentaires retirés. */
function cssToken(name: string): string {
  const withoutComments = tokensCss.replace(/\/\*[\s\S]*?\*\//g, "");
  const match = new RegExp(`${name}\\s*:\\s*([^;]+);`).exec(withoutComments);
  if (match?.[1] === undefined) {
    throw new Error(`Token absent : ${name}`);
  }
  return match[1].trim();
}

describe("tokens de mouvement (docs/02 §8 bis)", () => {
  it("donnent les mêmes durées en CSS et pour Motion", () => {
    expect(cssToken("--duration-fast")).toBe(`${String(DURATION.fast * 1000)}ms`);
    expect(cssToken("--duration-standard")).toBe(`${String(DURATION.standard * 1000)}ms`);
    expect(cssToken("--duration-ample")).toBe(`${String(DURATION.ample * 1000)}ms`);
    expect(cssToken("--stagger-step")).toBe(`${String(STAGGER_STEP * 1000)}ms`);
    expect(cssToken("--reduced-fade")).toBe(`${String(REDUCED_FADE * 1000)}ms`);
  });

  it("donnent les mêmes courbes en CSS et pour Motion", () => {
    for (const [name, curve] of Object.entries(EASE)) {
      expect(cssToken(`--ease-${name}`)).toBe(`cubic-bezier(${curve.join(", ")})`);
    }
  });

  it("restent courts : aucune animation ne retarde une action", () => {
    expect(DURATION.fast).toBeLessThan(DURATION.standard);
    expect(DURATION.standard).toBeLessThan(DURATION.ample);
    expect(DURATION.ample).toBeLessThanOrEqual(0.5);
  });
});
