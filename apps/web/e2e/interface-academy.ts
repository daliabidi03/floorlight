import type { Page } from "@playwright/test";

import academy from "../src/test/fixtures/academy.json" with { type: "json" };

const LESSON_PATH = "/api/v1/lessons/";
const lessons: Record<string, unknown> = academy.lessons;
const ATTEMPT_ID = "aaaaaaaa-1111-2222-3333-444444444444";

interface InterfaceQuestion {
  lessonSlug: string;
  position: number;
  prompt: string;
  choices: string[];
}

/**
 * Correction simulée de l'interface seule : chaque réponse choisie est tenue pour juste. La vraie
 * correction, faite par core-api, est vérifiée par les parcours sur la plateforme démarrée.
 */
function allRight(kind: "LESSON" | "EVALUATION", questions: InterfaceQuestion[], chosen: number[]) {
  return {
    kind,
    score: questions.length,
    questionCount: questions.length,
    requiredScore: Math.ceil(questions.length * (kind === "LESSON" ? 0.8 : 0.7)),
    isPassed: true,
    answers: questions.map((question, index) => ({
      ...question,
      chosenIndex: chosen[index] ?? 0,
      answerIndex: chosen[index] ?? 0,
      isCorrect: true,
      explanation: "Explication de l'interface seule.",
    })),
  };
}

/** Une progression vide : rien de lu, rien de passé. */
function emptyProgress() {
  return {
    courses: academy.courses.courses.map((course) => ({
      level: course.level,
      title: course.title,
      lessonCount: course.lessons.length,
      readCount: 0,
      passedCount: 0,
      lessons: course.lessons.map((lesson) => ({
        lesson,
        readAt: null,
        bestScore: null,
        isPassed: false,
      })),
      evaluation: null,
    })),
    skills: [],
    activity: [],
  };
}

/**
 * Académie de l'interface seule (API simulée) : les parcours, les leçons et leurs quiz relevés sur
 * la plateforme (src/test/fixtures/academy.json) ; une leçon inconnue répond 404, comme core-api.
 */
export async function mockAcademy(page: Page): Promise<void> {
  const quizzes: Record<string, { questions: InterfaceQuestion[] } | undefined> = academy.quizzes;
  await page.route("**/api/v1/homework", (route) => route.fulfill({ json: { homework: [] } }));
  await page.route("**/api/v1/courses", (route) => route.fulfill({ json: academy.courses }));
  await page.route("**/api/v1/me/learning-progress", (route) =>
    route.fulfill({ json: emptyProgress() }),
  );
  await page.route("**/api/v1/courses/*/evaluations", (route) => {
    const questions = academy.courses.courses[0]?.lessons
      .flatMap((lesson) => quizzes[lesson.slug]?.questions.slice(0, 2) ?? [])
      .slice(0, 10);
    return route.fulfill({
      status: 201,
      json: { attemptId: ATTEMPT_ID, level: "BEGINNER", requiredScore: 7, questions },
    });
  });
  await page.route(`**/api/v1/evaluations/${ATTEMPT_ID}/answers`, (route) => {
    const chosen = (route.request().postDataJSON() as { answers: number[] }).answers;
    const questions = academy.courses.courses[0]?.lessons
      .flatMap((lesson) => quizzes[lesson.slug]?.questions.slice(0, 2) ?? [])
      .slice(0, 10);
    return route.fulfill({ json: allRight("EVALUATION", questions ?? [], chosen) });
  });
  await page.route(
    (url) => url.pathname.startsWith(LESSON_PATH),
    (route) => {
      const path = new URL(route.request().url()).pathname.slice(LESSON_PATH.length);
      const [slug = "", action] = path.split("/");
      if (action === "read") {
        return route.fulfill({ status: 204 });
      }
      if (action === "exercises") {
        return route.fulfill({ json: [] });
      }
      if (action === "quiz") {
        if (route.request().method() === "POST") {
          const chosen = (route.request().postDataJSON() as { answers: number[] }).answers;
          return route.fulfill({
            status: 201,
            json: allRight("LESSON", quizzes[slug]?.questions ?? [], chosen),
          });
        }
        return route.fulfill({ json: quizzes[slug] });
      }
      const lesson = lessons[slug];
      return lesson === undefined
        ? route.fulfill({
            status: 404,
            contentType: "application/problem+json",
            json: {
              status: 404,
              code: "LESSON_NOT_FOUND",
              detail: "Cette leçon n'existe pas ou plus.",
            },
          })
        : route.fulfill({ json: lesson });
    },
  );
}
