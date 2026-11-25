import type {
  CourseProgressResponse,
  LessonProgressResponse,
} from "@/shared/lib/api/generated/core-api";

/**
 * L'état d'une leçon, tel que le serveur le donne (EXT-239 § 0.2) : validée (quiz réussi), quiz
 * tenté sans être réussi, lue, ou pas encore lue. Aucun état n'est déduit d'un autre ; « en
 * cours » n'existe pas côté serveur et ne s'affiche pas.
 */
export type LessonState = "PASSED" | "ATTEMPTED" | "READ" | "UNREAD";

export function lessonStateOf(state: LessonProgressResponse | undefined): LessonState {
  if (state === undefined) {
    return "UNREAD";
  }
  if (state.isPassed) {
    return "PASSED";
  }
  if (state.bestScore !== null) {
    return "ATTEMPTED";
  }
  return state.readAt === null ? "UNREAD" : "READ";
}

export const LESSON_STATE_LABELS: Record<LessonState, string> = {
  PASSED: "Validée",
  ATTEMPTED: "Quiz à reprendre",
  READ: "Lue, quiz à passer",
  UNREAD: "À lire",
};

/** « 2 validées », « 1 lue », « 5 à lire », « 1 quiz à reprendre ». */
export function lessonStateCount(state: LessonState, count: number): string {
  const isPlural = count > 1;
  const words: Record<LessonState, string> = {
    PASSED: isPlural ? "validées" : "validée",
    ATTEMPTED: isPlural ? "quiz à reprendre" : "quiz à reprendre",
    READ: isPlural ? "lues, quiz à passer" : "lue, quiz à passer",
    UNREAD: "à lire",
  };
  return `${String(count)} ${words[state]}`;
}

/** La progression de toute l'Académie : la somme de celles des parcours, sans moyenne inventée. */
export interface OverallProgress {
  passedLessons: number;
  lessons: number;
  passedExercises: number;
  exercises: number;
}

export function overallProgressOf(courses: CourseProgressResponse[]): OverallProgress {
  return courses.reduce<OverallProgress>(
    (sum, course) => ({
      passedLessons: sum.passedLessons + course.passedCount,
      lessons: sum.lessons + course.lessonCount,
      passedExercises: sum.passedExercises + course.exercisesPassed,
      exercises: sum.exercises + course.exerciseCount,
    }),
    { passedLessons: 0, lessons: 0, passedExercises: 0, exercises: 0 },
  );
}
