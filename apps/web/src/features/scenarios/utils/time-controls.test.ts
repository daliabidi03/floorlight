import { describe, expect, it } from "vitest";

import { FAKE_RUN_PLAYED } from "@/test/fake-scenarios";

import { compressionText, durationText, tickMilliseconds } from "./time-controls";

describe("Le temps compressé (EXT-82)", () => {
  it("écrit une durée en secondes, minutes ou heures", () => {
    expect(durationText(45)).toBe("45 s");
    expect(durationText(348)).toBe("5 min 48 s");
    expect(durationText(120)).toBe("2 min");
    expect(durationText(3720)).toBe("1 h 02 min");
  });

  it("dit ce que la vitesse compresse : 20 séances à 6 s, soit 2 minutes", () => {
    expect(tickMilliseconds("normal")).toBe(6000);
    expect(compressionText(FAKE_RUN_PLAYED, "normal")).toBe("20 séances de bourse jouées en 2 min");
  });

  it("donne pour une crise réelle sa vraie durée, du premier au dernier jour", () => {
    const crisis = {
      ...FAKE_RUN_PLAYED,
      sessionCount: 58,
      scenario: {
        ...FAKE_RUN_PLAYED.scenario,
        history: { firstDay: "2008-08-29", lastDay: "2008-11-20" },
      },
    };

    // 83 jours de calendrier ; 58 séances à 6 s = 348 s
    expect(compressionText(crisis, "normal")).toBe(
      "83 jours de crise (du 29/08/2008 au 20/11/2008) joués en 5 min 48 s",
    );
  });
});
