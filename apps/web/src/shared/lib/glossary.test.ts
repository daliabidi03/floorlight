import { describe, expect, it } from "vitest";

import glossary from "@/test/fixtures/glossary.json";

import { GLOSSARY_CODES } from "./glossary";

/**
 * Les codes connus de l'interface et ceux du glossaire central (core-api, exporté par
 * « task api:export ») sont exactement les mêmes : aucune bulle sans définition, aucun terme oublié.
 */
describe("glossaire central", () => {
  it("chaque code utilisé par l'interface existe dans le glossaire, et réciproquement", () => {
    const glossaryCodes = glossary.terms.map(({ code }) => code).sort();

    expect([...GLOSSARY_CODES].sort()).toEqual(glossaryCodes);
  });

  it("chaque terme a une définition et un exemple chiffré", () => {
    for (const term of glossary.terms) {
      expect(term.definition.length).toBeGreaterThanOrEqual(10);
      expect(term.example).toMatch(/[0-9]/);
    }
  });
});
