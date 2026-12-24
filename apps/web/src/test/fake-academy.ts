import type {
  CoursesResponse,
  ExerciseResponse,
  LearningProgressResponse,
  LessonQuizResponse,
  LessonResponse,
  QuizResultResponse,
} from "@/shared/lib/api/generated/core-api";

import type { FakeHandler } from "./fake-api";
import academy from "./fixtures/academy.json";
import { jsonResponse } from "./render";

/**
 * Contenu de l'Académie tel que l'API le sert (GET /api/v1/courses, /api/v1/lessons/{slug} et
 * /api/v1/lessons/{slug}/quiz, relevés le 02/11/2026 sur la plateforme, compte de démonstration
 * trader) : les vrais parcours, les vraies leçons et leurs quiz, sans les bonnes réponses.
 */
export const FAKE_COURSES = academy.courses as CoursesResponse;
export const FAKE_LESSONS = academy.lessons as Record<string, LessonResponse>;
export const FAKE_QUIZZES = academy.quizzes as Record<string, LessonQuizResponse>;

/** Les bonnes réponses du quiz de « Passer son premier ordre », telles qu'écrites dans la leçon. */
export const FIRST_ORDER_ANSWERS = [3, 0, 1, 2, 3];

export function fakeLesson(slug: string): LessonResponse {
  const lesson = FAKE_LESSONS[slug];
  if (lesson === undefined) {
    throw new Error(`Leçon absente du relevé : ${slug}`);
  }
  return lesson;
}

/** La leçon qui a un exercice dans ces données de test, et cet exercice, pas encore fait. */
export const EXERCISE_LESSON = "stop-loss-et-take-profit";
export const FAKE_EXERCISE: ExerciseResponse = {
  code: "stop-loss-a-5",
  title: "Un stop-loss à −5 %",
  instructions:
    "Protégez une de vos positions avec un stop-loss placé entre 4 % et 6 % sous son prix moyen d'achat.",
  simulatorLink: { label: "Ouvrir mes portefeuilles", path: "/portfolios" },
  isPassed: false,
  lastCheck: null,
};

/** Une progression vide : rien de lu, rien de passé. */
export function fakeProgress(
  overrides: Partial<LearningProgressResponse> = {},
): LearningProgressResponse {
  return {
    courses: FAKE_COURSES.courses.map((course) => ({
      level: course.level,
      title: course.title,
      lessonCount: course.lessons.length,
      readCount: 0,
      passedCount: 0,
      lessons: course.lessons.map((lesson) => ({
        lesson,
        readAt: null,
        bestScore: null,
        questionCount: null,
        isPassed: false,
      })),
      evaluation: null,
      exerciseCount: 0,
      exercisesPassed: 0,
    })),
    skills: [],
    activity: [],
    ...overrides,
  };
}

/** La correction d'un quiz, comme le serveur la renverrait pour ces réponses et ces bonnes réponses. */
export function fakeGradedResult(
  quiz: LessonQuizResponse,
  chosen: number[],
  answers: number[],
): QuizResultResponse {
  const graded = quiz.questions.map((question, index) => ({
    lessonSlug: question.lessonSlug,
    position: question.position,
    prompt: question.prompt,
    choices: question.choices,
    chosenIndex: chosen[index] ?? 0,
    answerIndex: answers[index] ?? 0,
    isCorrect: chosen[index] === answers[index],
    explanation: `Explication de la question ${String(index + 1)}.`,
  }));
  const score = graded.filter((answer) => answer.isCorrect).length;
  return {
    kind: "LESSON",
    score,
    questionCount: graded.length,
    requiredScore: quiz.requiredScore,
    isPassed: score >= quiz.requiredScore,
    answers: graded,
  };
}

/** Les routes de l'Académie : parcours, leçons, quiz, lecture et progression. */
export function academyHandlers(
  progress: LearningProgressResponse = fakeProgress(),
): Record<string, FakeHandler> {
  const handlers: Record<string, FakeHandler> = {
    "GET /api/v1/homework": () => jsonResponse(200, { homework: [] }),
    "GET /api/v1/courses": () => jsonResponse(200, FAKE_COURSES),
    "GET /api/v1/me/learning-progress": () => jsonResponse(200, progress),
  };
  for (const [slug, lesson] of Object.entries(FAKE_LESSONS)) {
    handlers[`GET /api/v1/lessons/${slug}`] = () => jsonResponse(200, lesson);
    handlers[`POST /api/v1/lessons/${slug}/read`] = () => new Response(null, { status: 204 });
  }
  for (const [slug, quiz] of Object.entries(FAKE_QUIZZES)) {
    handlers[`GET /api/v1/lessons/${slug}/quiz`] = () => jsonResponse(200, quiz);
    handlers[`GET /api/v1/lessons/${slug}/exercises`] = () =>
      jsonResponse(200, slug === EXERCISE_LESSON ? [FAKE_EXERCISE] : []);
  }
  return handlers;
}
