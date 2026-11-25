import { describe, expect, it } from "vitest";

import type { LearnerResponse } from "@/shared/lib/api/generated/core-api";

import { byRecentActivity, filterLearners, isActive } from "./learner-activity";

const NOW = new Date("2026-11-25T12:00:00Z");

function learner(
  userId: string,
  displayName: string,
  lastActivityAt: string | null,
): LearnerResponse {
  return {
    userId,
    displayName,
    isDemo: false,
    lessonsRead: 0,
    lessonQuizzesPassed: 0,
    evaluationsPassed: 0,
    exercisesPassed: 0,
    lastActivityAt,
  };
}

const ALICE = learner("a", "Alice", "2026-11-24T12:00:00Z");
const BOB = learner("b", "Bob", "2026-11-10T12:00:00Z");
const CLARA = learner("c", "Clara", null);

describe("activité d'un apprenant (EXT-239 § 7.4)", () => {
  it("est active sur la fenêtre de core-api, bornes comprises, et jamais sans activité", () => {
    expect(isActive(ALICE, 7, NOW)).toBe(true);
    expect(isActive(learner("d", "D", "2026-11-18T12:00:00Z"), 7, NOW)).toBe(true);
    expect(isActive(BOB, 7, NOW)).toBe(false);
    expect(isActive(CLARA, 7, NOW)).toBe(false);
  });

  it("filtre par recherche, activité et difficulté, sans changer l'ordre reçu", () => {
    const options = {
      query: "",
      windowDays: 7,
      strugglingIds: new Set(["b"]),
      now: NOW,
      normalize: (text: string) => text.toLowerCase(),
    };
    const all = [ALICE, BOB, CLARA];
    expect(filterLearners(all, { ...options, activity: "ALL" })).toEqual(all);
    expect(filterLearners(all, { ...options, activity: "ACTIVE" })).toEqual([ALICE]);
    expect(filterLearners(all, { ...options, activity: "INACTIVE" })).toEqual([BOB, CLARA]);
    expect(filterLearners(all, { ...options, activity: "STRUGGLING" })).toEqual([BOB]);
    expect(filterLearners(all, { ...options, activity: "ALL", query: "cla" })).toEqual([CLARA]);
  });
});

describe("ordre du tableau (EXT-239 § 7.5)", () => {
  it("met le plus récemment actif en tête, puis ceux qui n'ont rien fait, à égalité par pseudonyme", () => {
    const zoe = learner("z", "Zoé", null);
    expect(byRecentActivity([CLARA, BOB, zoe, ALICE]).map((item) => item.displayName)).toEqual([
      "Alice",
      "Bob",
      "Clara",
      "Zoé",
    ]);
  });
});
