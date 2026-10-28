import { describe, expect, it } from "vitest";

import { fakeMarketStatus } from "@/test/fake-market";

import { formatReplaySpeed, replayMoment } from "./replay-clock";

const REPLAY = {
  simulatedAt: "2020-03-02T14:30:00Z",
  speed: 60,
  startDate: "2020-03-02",
  isFinished: false,
};

describe("replayMoment", () => {
  it("prolonge l'instant rejoué depuis le dernier battement de cœur, à la vitesse du rejeu", () => {
    const status = fakeMarketStatus({
      mode: "HISTORICAL_REPLAY",
      source: "HISTORICAL_REPLAY",
      heartbeatAt: "2026-10-28T10:00:00Z",
      replay: REPLAY,
    });

    // 3 s réelles à ×60 → 3 minutes rejouées
    expect(replayMoment(status, new Date("2026-10-28T10:00:03Z"))).toEqual(
      new Date("2020-03-02T14:33:00Z"),
    );
  });

  it("s'arrête à la fin de l'historique, ou quand le fil des prix est arrêté", () => {
    const finished = fakeMarketStatus({
      heartbeatAt: "2026-10-28T10:00:00Z",
      replay: { ...REPLAY, isFinished: true },
    });
    const stopped = fakeMarketStatus({
      heartbeatAt: "2026-10-28T10:00:00Z",
      isFeedRunning: false,
      replay: REPLAY,
    });
    const later = new Date("2026-10-28T10:05:00Z");

    expect(replayMoment(finished, later)).toEqual(new Date("2020-03-02T14:30:00Z"));
    expect(replayMoment(stopped, later)).toEqual(new Date("2020-03-02T14:30:00Z"));
  });

  it("n'existe pas hors du mode Rejeu", () => {
    expect(replayMoment(fakeMarketStatus(), new Date())).toBeNull();
  });
});

describe("formatReplaySpeed", () => {
  it("écrit la vitesse comme un multiplicateur", () => {
    expect(formatReplaySpeed(1000)).toBe("×1000");
  });
});
