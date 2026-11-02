import { describe, expect, it } from "vitest";

import { countedName, seeResultsLabel } from "./counted-name";

const INSTRUMENTS = { one: "instrument", other: "instruments" };

describe("countedName", () => {
  it("écrit le nombre en entier, accordé", () => {
    expect(countedName("Actions", 956)).toBe("Actions, 956 résultats");
    expect(countedName("Actions", 1)).toBe("Actions, 1 résultat");
    expect(countedName("Actions", null)).toBe("Actions");
  });
});

describe("seeResultsLabel", () => {
  it("dit combien de résultats on va voir, accordé et au format français", () => {
    expect(seeResultsLabel(1, INSTRUMENTS)).toBe("Voir 1 instrument");
    expect(seeResultsLabel(1082, INSTRUMENTS)).toBe("Voir 1 082 instruments");
  });

  it("dit qu'il n'y a aucun résultat, ou reste neutre tant que le nombre est inconnu", () => {
    expect(seeResultsLabel(0, INSTRUMENTS)).toBe("Aucun résultat : fermer");
    expect(seeResultsLabel(null, INSTRUMENTS)).toBe("Voir les instruments");
  });
});
