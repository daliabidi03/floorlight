import { describe, expect, it } from "vitest";

import { portfolioOptionLabel } from "./portfolio-label";

describe("nom d'un portefeuille dans une liste (EXT-28)", () => {
  it("étiquette le portefeuille d'exemple, même renommé", () => {
    expect(portfolioOptionLabel({ name: "Mon essai", kind: "EXAMPLE" })).toBe(
      "Mon essai · Exemple",
    );
  });

  it("laisse les autres portefeuilles tels quels", () => {
    expect(portfolioOptionLabel({ name: "Long terme", kind: "PERSONAL" })).toBe("Long terme");
    expect(portfolioOptionLabel({ name: "Concours", kind: "COMPETITION" })).toBe("Concours");
  });
});
