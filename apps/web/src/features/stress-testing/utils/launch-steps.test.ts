import { describe, expect, it } from "vitest";

import { resultsPath, runHeadline, stepStates } from "./launch-steps";

describe("les étapes d'un stress test (EXT-175)", () => {
  it("lit l'étape en cours à l'avancement du calcul", () => {
    expect(stepStates(0, "QUEUED")).toEqual(["current", "waiting", "waiting", "waiting"]);
    expect(stepStates(40, "RUNNING")).toEqual(["done", "done", "current", "waiting"]);
    expect(stepStates(90, "RUNNING")).toEqual(["done", "done", "done", "current"]);
    expect(stepStates(100, "SUCCEEDED")).toEqual(["done", "done", "done", "done"]);
  });

  it("résume un test en trois chiffres, et mène à son espace de résultats (EXT-176)", () => {
    const line = (start: number, values: number[]) => ({ code: "SOLVENCY_RATIO", start, values });
    const headline = runHeadline([
      { indicators: [line(0.14, [0.12, 0.11, 0.115])], worstZone: "ORANGE" },
      { indicators: [line(0.12, [0.09, 0.08, 0.085])], worstZone: "RED" },
    ]);

    expect(headline).toEqual({ count: 2, lowestSolvency: 0.08, redCount: 1 });
    expect(resultsPath("run-1")).toBe("/stress-testing/results/run-1");
  });
});
