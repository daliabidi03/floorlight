import { describe, expect, it } from "vitest";

import { FAKE_RUN_FINISHED, FAKE_RUN_PLAYED } from "@/test/fake-scenarios";

import { phaseStories } from "./phase-story";

describe("Ce qui s'est passé et pourquoi (EXT-82)", () => {
  it("chiffre l'effet de chaque phase sur ses propres séances, la plus récente d'abord", () => {
    const stories = phaseStories(FAKE_RUN_FINISHED);

    expect(stories.map((story) => [story.firstSession, story.lastSession])).toEqual([
      [12, 20],
      [9, 11],
      [1, 8],
    ]);
    // La semaine noire : les actions passent de 102,00 (séance 8) à 79,56 (séance 11), soit -22 %
    const blackWeek = stories[1]?.effects.find((effect) => effect.asset === "ACTIONS");
    expect(blackWeek?.change).toBeCloseTo(79.56 / 102 - 1, 10);
    expect(blackWeek?.change).toBeCloseTo(-0.22, 10);
    expect(stories.every((story) => !story.isCurrent)).toBe(true);
  });

  it("marque la phase en cours et ne compte que les séances jouées", () => {
    const [current] = phaseStories(FAKE_RUN_PLAYED);

    expect(current).toMatchObject({ firstSession: 1, lastSession: 5, isCurrent: true });
    expect(current?.why).not.toBe("");
  });
});
