import { describe, expect, it } from "vitest";

import { formatCount } from "./format-count";

describe("nombres de l'accueil", () => {
  it("garde un séparateur des milliers que Bodoni Moda dessine", () => {
    expect(formatCount(1105)).toBe("1\u00a0105");
    expect(formatCount(956)).toBe("956");
    expect(formatCount(1234567)).toBe("1\u00a0234\u00a0567");
  });
});
