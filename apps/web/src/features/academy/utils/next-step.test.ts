import { describe, expect, it } from "vitest";

import type {
  CourseProgressResponse,
  CourseResponse,
  LessonOutlineResponse,
} from "@/shared/lib/api/generated/core-api";

import { nextStepOf, recommendedStep, remainingTimeText } from "./next-step";

function lesson(slug: string, durationMinutes: number): LessonOutlineResponse {
  return { slug, title: `Leçon ${slug}`, summary: "", durationMinutes, assetClass: null };
}

const BEGINNER: CourseResponse = {
  level: "BEGINNER",
  title: "Débuter",
  summary: "",
  lessons: [lesson("a", 6), lesson("b", 8), lesson("c", 10)],
};
const INTERMEDIATE: CourseResponse = {
  ...BEGINNER,
  level: "INTERMEDIATE",
  lessons: [lesson("d", 9)],
};

function progress(
  course: CourseResponse,
  passed: string[],
  isEvaluationPassed: boolean | null = null,
): CourseProgressResponse {
  return {
    level: course.level,
    title: course.title,
    lessonCount: course.lessons.length,
    readCount: passed.length,
    passedCount: passed.length,
    exerciseCount: 0,
    exercisesPassed: 0,
    evaluation:
      isEvaluationPassed === null
        ? null
        : { bestScore: 8, questionCount: 10, isPassed: isEvaluationPassed, attemptCount: 1 },
    lessons: course.lessons.map((outline) => ({
      lesson: { slug: outline.slug, title: outline.title },
      readAt: null,
      isPassed: passed.includes(outline.slug),
      bestScore: null,
      questionCount: 0,
    })),
  } as CourseProgressResponse;
}

describe("prochaine étape dans l'Académie (EXT-31)", () => {
  it("conseille la première leçon non validée, avec ce qu'il reste à lire", () => {
    expect(nextStepOf(BEGINNER, progress(BEGINNER, ["a"]))).toEqual({
      kind: "LESSON",
      lesson: BEGINNER.lessons[1],
      position: 2,
      remainingLessons: 2,
      remainingMinutes: 18,
    });
  });

  it("toutes les leçons validées : l'évaluation finale, puis le parcours est fait", () => {
    expect(nextStepOf(BEGINNER, progress(BEGINNER, ["a", "b", "c"])).kind).toBe("EVALUATION");
    expect(nextStepOf(BEGINNER, progress(BEGINNER, ["a", "b", "c"], true)).kind).toBe("DONE");
  });

  it("un premier visiteur commence par la première leçon du parcours débutant", () => {
    const step = recommendedStep([BEGINNER, INTERMEDIATE], null);

    expect(step?.course.level).toBe("BEGINNER");
    expect(step?.isFirstVisit).toBe(true);
    expect(step?.step).toMatchObject({ kind: "LESSON", position: 1, remainingMinutes: 24 });
  });

  it("un parcours fait laisse la place au suivant", () => {
    const step = recommendedStep(
      [BEGINNER, INTERMEDIATE],
      [progress(BEGINNER, ["a", "b", "c"], true), progress(INTERMEDIATE, [])],
    );

    expect(step?.course.level).toBe("INTERMEDIATE");
    expect(step?.isFirstVisit).toBe(false);
  });

  it("dit le temps qui reste en heures et minutes", () => {
    expect(remainingTimeText(40)).toBe("40 min");
    expect(remainingTimeText(85)).toBe("1 h 25");
    expect(remainingTimeText(120)).toBe("2 h");
  });
});
