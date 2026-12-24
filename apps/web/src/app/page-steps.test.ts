import { describe, expect, it } from "vitest";

import { PAGE_STEPS, pageStepsOf } from "./page-steps";

const everything = () => true;
const nothing = () => false;
const only =
  (...permissions: string[]) =>
  (permission: string) =>
    permissions.includes(permission);

describe("« Comment faire » des pages Analyse et IA, Formation et Risques (EXT-250)", () => {
  it("donne deux ou trois gestes courts à chacune des douze pages", () => {
    expect(Object.keys(PAGE_STEPS)).toHaveLength(12);
    for (const [path, variants] of Object.entries(PAGE_STEPS)) {
      for (const { steps } of variants) {
        expect(steps.length, path).toBeGreaterThanOrEqual(2);
        expect(steps.length, path).toBeLessThanOrEqual(3);
      }
      // Sans permission particulière, chacune a encore un mode d'emploi
      expect(pageStepsOf(path, everything), path).not.toBeNull();
    }
  });

  it("dit à chacun ses gestes selon son rôle", () => {
    expect(pageStepsOf("/structuring", only("structuring:manage"))?.[0]).toMatch(/^Construisez/);
    expect(pageStepsOf("/structuring", nothing)?.[0]).toBe("Ouvrez un modèle publié");
    expect(pageStepsOf("/arena", only("arena:compete"))?.[0]).toBe("Inscrivez-vous à un concours");
    expect(pageStepsOf("/arena", nothing)?.[0]).toMatch(/^Créez un concours/);
    expect(pageStepsOf("/stress-testing/scenarios-and-thresholds", nothing)).toHaveLength(2);
  });

  it("ne montre rien ailleurs", () => {
    expect(pageStepsOf("/portfolios", everything)).toBeNull();
  });
});
