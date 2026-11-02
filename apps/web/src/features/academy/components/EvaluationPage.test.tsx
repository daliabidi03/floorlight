import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { EvaluationResponse, LessonQuizResponse } from "@/shared/lib/api/generated/core-api";
import { academyHandlers, FAKE_COURSES, FAKE_QUIZZES, fakeGradedResult } from "@/test/fake-academy";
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
    await userEvent.click(screen.getByRole("button", { name: "Commencer l'évaluation" }));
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
