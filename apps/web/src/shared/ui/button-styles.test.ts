import { describe, expect, it } from "vitest";

import { type ButtonVariant, buttonClassNames } from "./button-styles";

const VARIANTS: ButtonVariant[] = ["primary", "secondary", "ghost", "danger"];

describe("bouton désactivé (EXT-241, partie D)", () => {
  it("se lit inactif, jamais comme le bouton actif assombri", () => {
    for (const variant of VARIANTS) {
      const classes = buttonClassNames(variant).split(" ");
      // L'ancien style gardait le fond ivoire à moitié transparent : « actif assombri »
      expect(classes).not.toContain("disabled:opacity-50");
      expect(classes).toContain("disabled:text-text-muted");
      expect(classes).toContain("disabled:border-dashed");
      expect(classes).toContain("aria-disabled:border-dashed");
    }
    expect(buttonClassNames("primary").split(" ")).toContain("disabled:bg-surface-2");
  });
});
