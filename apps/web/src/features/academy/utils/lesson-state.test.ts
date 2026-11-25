import { describe, expect, it } from "vitest";

import { lessonStateOf, overallProgressOf } from "./lesson-state";

const LESSON = {
  slug: "lire-un-prix",
  title: "Lire un prix",
  summary: "",
  durationMinutes: 6,
  assetClass: null,
};

describe("l'état d'une leçon, tel que le serveur le donne (EXT-239)", () => {
  it("ne déduit jamais un état d'un autre", () => {
    expect(lessonStateOf(undefined)).toBe("UNREAD");
    const read = {
      lesson: LESSON,
      readAt: "2026-11-20T10:00:00Z",
      bestScore: null,
      questionCount: null,
      isPassed: false,
    };
    expect(lessonStateOf(read)).toBe("READ");
    expect(lessonStateOf({ ...read, bestScore: 2, questionCount: 5 })).toBe("ATTEMPTED");
    expect(lessonStateOf({ ...read, bestScore: 5, questionCount: 5, isPassed: true })).toBe(
      "PASSED",
    );
    // Un quiz réussi sans lecture inscrite reste validé : le serveur fait foi
    expect(lessonStateOf({ ...read, readAt: null, isPassed: true, bestScore: 5 })).toBe("PASSED");
  });

  it("additionne les parcours, sans moyenne", () => {
    const course = {
      level: "BEGINNER" as const,
      title: "Débutant",
      lessonCount: 8,
      readCount: 3,
      passedCount: 2,
      lessons: [],
      evaluation: null,
      exerciseCount: 7,
      exercisesPassed: 1,
    };
    expect(
      overallProgressOf([
        course,
        {
          ...course,
          level: "ADVANCED",
          lessonCount: 7,
          passedCount: 0,
          exerciseCount: 4,
          exercisesPassed: 0,
        },
      ]),
    ).toEqual({
      passedLessons: 2,
      lessons: 15,
      passedExercises: 1,
      exercises: 11,
    });
  });
});
