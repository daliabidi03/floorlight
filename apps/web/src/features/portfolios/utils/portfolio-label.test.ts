import { describe, expect, it } from "vitest";

import { portfolioName, portfolioOptionLabel } from "./portfolio-label";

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

  it("ne répète pas « Concours » devant un titre qui le dit déjà", () => {
    expect(portfolioName("Concours : Concours de la promotion")).toBe("Concours de la promotion");
    expect(portfolioName("Concours : Défi du mois")).toBe("Concours : Défi du mois");
  });
});
