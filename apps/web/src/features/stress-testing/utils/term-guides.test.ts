import { describe, expect, it } from "vitest";

import { thresholdText } from "./term-guides";

const SPACE = /\s/g;

describe("le seuil d'un indicateur, en clair (EXT-177)", () => {
  it("dit le sens où il compte et d'où il vient", () => {
    expect(
      thresholdText({ red: 0.1, orange: 0.12, isLowBad: true, basis: "REGULATORY" }).replace(
        SPACE,
        " ",
      ),
    ).toBe("Rouge sous 10,0 % (minimum de la BCT), orange sous 12,0 %.");
    expect(
      thresholdText({ red: 0.2, orange: 0.15, isLowBad: false, basis: "READING_MARK" }).replace(
        SPACE,
        " ",
      ),
    ).toBe("Rouge au-dessus de 20,0 % (repère de lecture), orange au-dessus de 15,0 %.");
  });
});
