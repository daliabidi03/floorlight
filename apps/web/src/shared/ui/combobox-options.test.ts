import { describe, expect, it } from "vitest";

import { type ComboboxOption, matchingOptions } from "./combobox-options";

const OPTIONS: ComboboxOption[] = [
  { value: "KOK", label: "KOK · Kokusai" },
  { value: "BKO", label: "BKO · Banque" },
  { value: "KO", label: "KO · Coca-Cola" },
  { value: "AIR", label: "AIR · Airbus" },
  { value: "MKO", label: "MKO · Kôchi" },
];

function valuesFor(text: string, limit = 8): string[] {
  return matchingOptions(OPTIONS, text, limit).map((option) => option.value);
}

describe("propositions d'une saisie", () => {
  it("place le code exact, puis les codes qui commencent par la saisie, puis le reste", () => {
    expect(valuesFor("ko")).toEqual(["KO", "KOK", "BKO", "MKO"]);
  });

  it("trouve un nom sans tenir compte des majuscules ni des accents", () => {
    expect(valuesFor("KOCHI")).toEqual(["MKO"]);
    expect(valuesFor("airbus")).toEqual(["AIR"]);
  });

  it("propose le début de la liste quand rien n'est saisi", () => {
    expect(valuesFor("  ", 2)).toEqual(["KOK", "BKO"]);
  });

  it("ne dépasse jamais la limite et ne propose rien si rien ne correspond", () => {
    expect(valuesFor("ko", 2)).toEqual(["KO", "KOK"]);
    expect(valuesFor("zzz")).toEqual([]);
  });
});
