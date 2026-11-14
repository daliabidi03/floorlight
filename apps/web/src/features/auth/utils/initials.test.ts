import { describe, expect, it } from "vitest";

import { initialsOf } from "./initials";

describe("les initiales de l'avatar (EXT-98)", () => {
  it("prend la première lettre des deux premiers mots, en capitales", () => {
    expect(initialsOf("Trader démo")).toBe("TD");
    expect(initialsOf("  élise   martin  dupont ")).toBe("ÉM");
    expect(initialsOf("Admin")).toBe("A");
    // La ponctuation n'est pas une lettre : jamais « T( »
    expect(initialsOf("Trader (démo)")).toBe("TD");
  });

  it("rien sans pseudonyme", () => {
    expect(initialsOf(null)).toBe("");
    expect(initialsOf("   ")).toBe("");
  });
});
