import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { academyHandlers, fakeProgress } from "@/test/fake-academy";
import { fakeAccount, sessionHandlers, stubPlatform, TRADER_PERMISSIONS } from "@/test/fake-api";
import { renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });

function openProgress(progress = fakeProgress()) {
  stubPlatform({ ...sessionHandlers(TRADER), ...academyHandlers(progress) });
  return renderAppAt("/academy/progress");
}

describe("Ma progression (FOR-07)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sans activité, dit par où commencer", async () => {
    await openProgress();

    expect(await screen.findByRole("heading", { level: 1, name: "Ma progression" })).toBeVisible();
    expect(await screen.findByText("Aucun quiz pour l'instant")).toBeVisible();
    expect(screen.getByText("Pas encore de compétence")).toBeVisible();
    expect(screen.getByText("Rien pour l'instant")).toBeVisible();
  });

  it("montre les parcours, les scores, les compétences acquises et l'activité", async () => {
    const progress = fakeProgress();
    const beginner = progress.courses[0];
    const lesson = beginner?.lessons[6];
    if (beginner === undefined || lesson === undefined) {
      throw new Error("parcours absent");
    }
    beginner.passedCount = 1;
    beginner.readCount = 1;
    beginner.lessons[6] = {
      ...lesson,
      readAt: "2026-11-02T09:00:00Z",
      bestScore: 4,
      questionCount: 5,
      isPassed: true,
    };
    progress.skills = [
      {
        skill: "Choisir entre un ordre au marché et un ordre à cours limité",
        lesson: lesson.lesson,
        acquiredAt: "2026-11-02T09:10:00Z",
      },
    ];
    progress.activity = [
      {
        kind: "EXERCISE",
        lesson: lesson.lesson,
        courseLevel: null,
        courseTitle: null,
        exerciseTitle: "Votre premier achat au marché",
        score: null,
        questionCount: null,
        isPassed: true,
        at: "2026-11-02T09:20:00Z",
      },
      {
        kind: "LESSON_QUIZ",
        lesson: lesson.lesson,
        courseLevel: null,
        courseTitle: null,
        exerciseTitle: null,
        score: 4,
        questionCount: 5,
        isPassed: true,
        at: "2026-11-02T09:10:00Z",
      },
      {
        kind: "LESSON_READ",
        lesson: lesson.lesson,
        courseLevel: null,
        courseTitle: null,
        exerciseTitle: null,
        score: null,
        questionCount: null,
        isPassed: null,
        at: "2026-11-02T09:00:00Z",
      },
    ];
    await openProgress(progress);

    expect(
      await screen.findByRole("progressbar", { name: "Progression du parcours Débutant" }),
    ).toHaveAttribute("aria-valuetext", "1 leçon validée sur 8");
    const scores = screen.getByRole("table", { name: "Meilleur score à chaque quiz passé" });
    expect(within(scores).getByRole("link", { name: "Passer son premier ordre" })).toBeVisible();
    expect(within(scores).getByText("4 sur 5")).toBeVisible();
    expect(
      screen.getByText("Choisir entre un ordre au marché et un ordre à cours limité"),
    ).toBeVisible();
    const activity = screen.getByRole("list", { name: "Mes dernières actions" });
    expect(within(activity).getAllByRole("listitem")[0]).toHaveTextContent(
      "Exercice réussi : Votre premier achat au marché (Passer son premier ordre)",
    );
    expect(within(activity).getAllByRole("listitem")[1]).toHaveTextContent(
      "Quiz « Passer son premier ordre » : 4 sur 5, réussi",
    );
    // 09:00 UTC = 10:00 à Tunis (fuseau des préférences de test)
    expect(within(activity).getAllByRole("listitem")[2]).toHaveTextContent("02/11/2026 10:00");
  });
});
