import { describe, expect, it } from "vitest";

import { breakingText, peakShock, peerSentence, returnPeriodText, shockValue } from "./analyses";

const SPACE = /\s/g;
const normalized = (text: string) => text.replace(SPACE, " ");

describe("textes des analyses du stress test (EXT-135 à EXT-141)", () => {
  it("écrit un choc avec son signe et son unité", () => {
    expect(normalized(shockValue("points", -4))).toBe("-4,0 pt");
    expect(normalized(shockValue("points", 1.5))).toBe("+1,5 pt");
    expect(normalized(shockValue("%", -30))).toBe("-30 %");
    // Le tourisme, le change, le pétrole et les retraits sont en % : l'unité vient de l'API
    expect(normalized(shockValue("%", -40))).toBe("-40 %");
  });

  it("retient l'écart le plus fort d'un choc", () => {
    expect(
      normalized(
        peakShock({
          variable: "UNEMPLOYMENT",
          label: "Chômage",
          unit: "points",
          values: [2, 4, 3],
        }),
      ),
    ).toBe("+4,0 pt");
  });

  it("dit le point de rupture dans les trois cas", () => {
    const base = { bankCode: "A", threshold: 0.1, startingSolvency: 0.13 };
    expect(breakingText({ ...base, isAlreadyBelow: false, multiple: 2.354 })).toBe("×2,35");
    expect(breakingText({ ...base, isAlreadyBelow: true, multiple: 0 })).toBe(
      "déjà sous le minimum",
    );
    expect(breakingText({ ...base, isAlreadyBelow: false, multiple: null })).toBe(
      "résiste à 8 fois ce scénario",
    );
  });

  it("borne la fréquence d'une année de crédit", () => {
    expect(returnPeriodText(39.6)).toBe("1 an sur 40");
    expect(returnPeriodText(1_000_000)).toBe("plus rare qu'une fois par million d'années");
  });

  it("situe une baisse parmi les pairs, au-dessus ou au-dessous de la médiane", () => {
    const position = {
      authority: "EBA",
      scenario: "Adverse",
      banks: 64,
      medianDepletion: 2.6,
      firstQuartile: 1.8,
      thirdQuartile: 3.4,
      shareLessHit: 0.8,
    };
    expect(peerSentence(position, 3.9)).toBe("Plus forte que 80 % des banques (médiane 2,6 pt).");
    expect(peerSentence({ ...position, shareLessHit: 0.25 }, 1.2)).toBe(
      "Plus faible que 75 % des banques (médiane 2,6 pt).",
    );
  });
});
