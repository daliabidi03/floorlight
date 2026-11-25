import { describe, expect, it } from "vitest";

import { currentEntryPath } from "./current-entry";

const PATHS = ["/dashboard", "/stress-testing", "/stress-testing/published", "/academy"];

describe("l'entrée de menu de la page ouverte (EXT-240)", () => {
  it("prend l'entrée la plus précise, une seule", () => {
    expect(currentEntryPath(PATHS, "/stress-testing/published")).toBe("/stress-testing/published");
    expect(currentEntryPath(PATHS, "/stress-testing")).toBe("/stress-testing");
  });

  it("garde l'entrée parente d'une page sans entrée", () => {
    expect(currentEntryPath(PATHS, "/stress-testing/results/abc")).toBe("/stress-testing");
    expect(currentEntryPath(PATHS, "/academy/lessons/la-var")).toBe("/academy");
  });

  it("ne confond pas un préfixe de mot avec un chemin parent", () => {
    expect(currentEntryPath(PATHS, "/academyx")).toBeNull();
    expect(currentEntryPath(PATHS, "/profile")).toBeNull();
  });
});
