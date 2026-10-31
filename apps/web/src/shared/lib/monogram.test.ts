import { describe, expect, it } from "vitest";

import { lettersOf, toneOf } from "./monogram";

describe("monogrammes générés (aucun logo de marque)", () => {
  it("garde au plus trois lettres du symbole, sans tiret", () => {
    expect(lettersOf("KO")).toBe("KO");
    expect(lettersOf("UST-2031")).toBe("UST");
    expect(lettersOf("tunindex")).toBe("TUN");
  });

  it("donne toujours la même teinte de la palette à un même symbole", () => {
    expect(toneOf("KO")).toBe(toneOf("KO"));
    expect(toneOf("KO")).toMatch(/^--chart-[1-6]$/);
  });
});
