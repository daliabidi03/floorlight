import type {
  CourseProgressResponse,
  CourseResponse,
  LessonOutlineResponse,
} from "@/shared/lib/api/generated/core-api";

import type { CourseLevelCode } from "./academy-text";

/** Le niveau d'un parcours, dit en clair (EXT-31). */
export const LEVEL_LABELS: Record<CourseLevelCode, string> = {
  BEGINNER: "Débutant",
  INTERMEDIATE: "Intermédiaire",
  ADVANCED: "Avancé",
};

/** Ce qu'il reste à faire dans un parcours, d'après la progression réelle. */
export type CourseNextStep =
  | {
      kind: "LESSON";
      lesson: LessonOutlineResponse;
      /** Place de la leçon dans le parcours, à partir de 1. */
      position: number;
      remainingLessons: number;
      remainingMinutes: number;
    }
  | { kind: "EVALUATION" }
  | { kind: "DONE" };

/**
 * La prochaine leçon conseillée : la première qui n'est pas encore validée, dans l'ordre du
 * parcours ; toutes validées, l'évaluation finale ; l'évaluation réussie, le parcours est fait.
 */
export function nextStepOf(
  course: CourseResponse,
  progress: CourseProgressResponse | null,
): CourseNextStep {
  const isPassed = (slug: string) =>
    progress?.lessons.some((state) => state.lesson.slug === slug && state.isPassed) ?? false;
  const remaining = course.lessons.filter((lesson) => !isPassed(lesson.slug));
  const next = remaining[0];
  if (next === undefined) {
    return progress?.evaluation?.isPassed === true ? { kind: "DONE" } : { kind: "EVALUATION" };
  }
  return {
    kind: "LESSON",
    lesson: next,
    position: course.lessons.indexOf(next) + 1,
    remainingLessons: remaining.length,
    remainingMinutes: remaining.reduce((sum, lesson) => sum + lesson.durationMinutes, 0),
  };
}

/** Ce que l'Académie conseille en premier : le premier parcours, par niveau, qui n'est pas fait. */
export interface RecommendedStep {
  course: CourseResponse;
  step: Exclude<CourseNextStep, { kind: "DONE" }>;
  /** Rien n'est encore validé nulle part : c'est un premier pas. */
  isFirstVisit: boolean;
}

export function recommendedStep(
  courses: CourseResponse[],
  progress: CourseProgressResponse[] | null,
): RecommendedStep | null {
  const progressOf = (course: CourseResponse) =>
    progress?.find((item) => item.level === course.level) ?? null;
  const isFirstVisit = (progress ?? []).every((item) => item.passedCount === 0);
  for (const course of courses) {
    const step = nextStepOf(course, progressOf(course));
    if (step.kind !== "DONE") {
      return { course, step, isFirstVisit };
    }
  }
  return null;
}

/** « 1 h 25 », « 40 min » : le temps qu'il reste à lire. */
export function remainingTimeText(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) {
    return `${String(rest)} min`;
  }
  return rest === 0 ? `${String(hours)} h` : `${String(hours)} h ${String(rest).padStart(2, "0")}`;
}
