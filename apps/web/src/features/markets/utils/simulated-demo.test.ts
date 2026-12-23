import { describe, expect, it } from "vitest";

import { simulatedDemo } from "./simulated-demo";

describe("simulatedDemo (F-MKT-27)", () => {
  it("part de 100 et redonne toujours la même courbe pour un symbole", () => {
    expect(simulatedDemo("KO")).toHaveLength(120);
    expect(simulatedDemo("KO")[0]).toBe(100);
    expect(simulatedDemo("KO")).toEqual(simulatedDemo("KO"));
  });

  it("change d'un symbole à l'autre et reste positive", () => {
    expect(simulatedDemo("KO")).not.toEqual(simulatedDemo("AAPL"));
    expect(simulatedDemo("KO").every((value) => value > 0)).toBe(true);
  });

  it("a une volatilité quotidienne proche de 1,2 %", () => {
    const values = ["KO", "AAPL", "IBM", "JPM"].map(simulatedDemo);
    const returns = values.flatMap((path) =>
      path.slice(1).map((value, index) => Math.log(value / (path[index] ?? value))),
    );
    const deviation = Math.sqrt(
      returns.reduce((sum, value) => sum + value ** 2, 0) / returns.length,
    );
    expect(deviation).toBeGreaterThan(0.0105);
    expect(deviation).toBeLessThan(0.0135);
  });
});
