import { describe, expect, it } from "vitest";

import { lettersOf, TONES, toneOf } from "./monogram";

describe("monogrammes générés (aucun logo de marque)", () => {
  it("garde au plus trois lettres du symbole, sans tiret", () => {
    expect(lettersOf("KO")).toBe("KO");
    expect(lettersOf("UST-2031")).toBe("UST");
    expect(lettersOf("tunindex")).toBe("TUN");
  });

  it("donne toujours la même teinte de la palette à un même symbole", () => {
    expect(toneOf("KO")).toBe(toneOf("KO"));
    expect(TONES).toContain(toneOf("KO"));
  });

  it("n'emprunte jamais une teinte proche du gain ou de la perte", () => {
    for (const reserved of ["--gain", "--loss", "--chart-3", "--chart-6"]) {
      expect(TONES).not.toContain(reserved);
    }
  });
});
