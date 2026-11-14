import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { EvaluationResponse, LessonQuizResponse } from "@/shared/lib/api/generated/core-api";
import {
  academyHandlers,
  FAKE_COURSES,
  FAKE_QUIZZES,
  fakeGradedResult,
  fakeProgress,
} from "@/test/fake-academy";
import {
  fakeAccount,
  sentJson,
  sessionHandlers,
  stubPlatform,
  TRADER_PERMISSIONS,
} from "@/test/fake-api";
import { jsonResponse, renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });
const ATTEMPT_ID = "aaaaaaaa-1111-2222-3333-444444444444";

/** Une évaluation du parcours Débutant : la première question de chaque leçon, puis les deuxièmes. */
function beginnerEvaluation(): EvaluationResponse {
  const quizzes = (FAKE_COURSES.courses[0]?.lessons ?? [])
    .map((lesson) => FAKE_QUIZZES[lesson.slug])
    .filter((quiz): quiz is LessonQuizResponse => quiz !== undefined);
  const questions = [0, 1]
    .flatMap((rank) => quizzes.map((quiz) => quiz.questions[rank]))
    .slice(0, 10);
  return {
    attemptId: ATTEMPT_ID,
    level: "BEGINNER",
    requiredScore: 7,
    questions: questions.filter((question) => question !== undefined),
  };
}

/** Coche la première réponse de chaque question. */
async function answerFirstChoices(form: HTMLElement) {
  for (const group of within(form).getAllByRole("group")) {
    const firstChoice = within(group).getAllByRole("radio").at(0);
    if (firstChoice === undefined) {
      throw new Error("question sans réponse possible");
    }
    await userEvent.click(firstChoice);
  }
}

function openEvaluation(level: string, extra = {}) {
  const evaluation = beginnerEvaluation();
  const fetchSpy = stubPlatform({
    ...sessionHandlers(TRADER),
    ...academyHandlers(),
    "POST /api/v1/courses/BEGINNER/evaluations": () => jsonResponse(201, evaluation),
    [`POST /api/v1/evaluations/${ATTEMPT_ID}/answers`]: (init) => {
      const chosen = (sentJson(init) as { answers: number[] }).answers;
      const result = fakeGradedResult(
        { lessonSlug: "", requiredScore: 7, questions: evaluation.questions },
        chosen,
        evaluation.questions.map(() => 0),
      );
      return jsonResponse(200, { ...result, kind: "EVALUATION" });
    },
    ...extra,
  });
  return { evaluation, fetchSpy, rendered: renderAppAt(`/academy/evaluations/${level}`) };
}

describe("Évaluation finale d'un parcours (FOR-08)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("tire 10 questions sur tout le parcours, puis corrige et explique la copie", async () => {
    openEvaluation("debutant");

    expect(
      await screen.findByRole("heading", { level: 1, name: "Évaluation finale : Débutant" }),
    ).toBeVisible();
    await userEvent.click(await screen.findByRole("button", { name: "Commencer l'évaluation" }));
    const form = await screen.findByRole("region", { name: "Questions de l'évaluation" });
    expect(within(form).getAllByRole("group")).toHaveLength(10);
    await answerFirstChoices(form);
    await userEvent.click(within(form).getByRole("button", { name: "Rendre ma copie" }));

    const correction = await screen.findByRole("region", { name: "Correction de l'évaluation" });
    expect(within(correction).getByRole("status")).toHaveTextContent(
      "10 bonnes réponses sur 10 : réussi, le parcours Débutant est validé.",
    );
    expect(within(correction).getByRole("button", { name: "Nouvelle évaluation" })).toBeVisible();
  });

  it("avant de commencer, montre où j'en suis et chaque leçon évaluée, avec son état (EXT-113)", async () => {
    const lessons = FAKE_COURSES.courses[0]?.lessons ?? [];
    const progress = fakeProgress();
    const beginner = progress.courses[0];
    const firstLesson = beginner?.lessons[0];
    if (beginner === undefined || firstLesson === undefined) {
      throw new Error("parcours Débutant absent du relevé");
    }
    beginner.passedCount = 1;
    beginner.exerciseCount = 4;
    beginner.exercisesPassed = 3;
    beginner.evaluation = { bestScore: 6, questionCount: 10, isPassed: false };
    firstLesson.isPassed = true;
    openEvaluation("debutant", {
      "GET /api/v1/me/learning-progress": () => jsonResponse(200, progress),
    });

    const figures = await screen.findByRole("region", { name: "Où j'en suis" });
    // Calculé à la main : meilleur score 6 sur 10, 1 leçon validée sur toutes, 3 exercices sur 4
    expect(figures).toHaveTextContent("Mon meilleur score6sur 10");
    expect(figures).toHaveTextContent(`Leçons validées1sur ${String(lessons.length)}`);
    expect(figures).toHaveTextContent("Exercices réussis3sur 4");
    const evaluated = screen.getByRole("heading", { level: 2, name: "Ce qui est évalué" });
    const list = evaluated.parentElement?.querySelector("ol");
    if (list === null || list === undefined) {
      throw new Error("liste des leçons évaluées absente");
    }
    expect(within(list).getAllByRole("listitem")).toHaveLength(lessons.length);
    expect(within(list).getAllByLabelText("Validée")).toHaveLength(1);
    expect(within(list).getByRole("link", { name: lessons[0]?.title ?? "" })).toHaveAttribute(
      "href",
      `/academy/lessons/${lessons[0]?.slug ?? ""}`,
    );
  });

  it("une copie déjà corrigée le dit", async () => {
    openEvaluation("debutant", {
      [`POST /api/v1/evaluations/${ATTEMPT_ID}/answers`]: () =>
        jsonResponse(409, {
          status: 409,
          code: "EVALUATION_ALREADY_SUBMITTED",
          detail: "Cette évaluation a déjà été corrigée : recommencez-en une.",
        }),
    });

    await userEvent.click(await screen.findByRole("button", { name: "Commencer l'évaluation" }));
    const form = await screen.findByRole("region", { name: "Questions de l'évaluation" });
    await answerFirstChoices(form);
    await userEvent.click(within(form).getByRole("button", { name: "Rendre ma copie" }));

    expect(
      await screen.findByText("Cette évaluation a déjà été corrigée : recommencez-en une."),
    ).toBeVisible();
  });

  it("un parcours inconnu le dit et ramène à l'Académie", async () => {
    openEvaluation("expert");

    expect(await screen.findByText("Parcours introuvable")).toBeVisible();
    expect(screen.getByRole("link", { name: "Voir les parcours" })).toHaveAttribute(
      "href",
      "/academy",
    );
  });
});
