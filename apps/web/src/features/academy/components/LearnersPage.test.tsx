import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { LearnerResponse } from "@/shared/lib/api/generated/core-api";
import { fakeProgress } from "@/test/fake-academy";
import { type FakeHandler, fakeAccount, sessionHandlers, stubPlatform } from "@/test/fake-api";
import { jsonResponse, renderAppAt } from "@/test/render";

const AMIRA: LearnerResponse = {
  userId: "a1",
  displayName: "Amira",
  isDemo: false,
  lessonsRead: 6,
  lessonQuizzesPassed: 4,
  evaluationsPassed: 1,
  exercisesPassed: 2,
  lastActivityAt: "2026-11-03T08:00:00Z",
};
const NEWCOMER: LearnerResponse = {
  userId: "b2",
  displayName: "Démo Élève 007",
  isDemo: true,
  lessonsRead: 0,
  lessonQuizzesPassed: 0,
  evaluationsPassed: 0,
  exercisesPassed: 0,
  lastActivityAt: null,
};

function platform(handlers: Record<string, FakeHandler> = {}) {
  return stubPlatform({
    ...sessionHandlers(fakeAccount({ roles: ["INSTRUCTOR"] })),
    "GET /api/v1/learners": () => jsonResponse(200, { learners: [AMIRA, NEWCOMER] }),
    "GET /api/v1/learners/a1/learning-progress": () => jsonResponse(200, fakeProgress()),
    ...handlers,
  });
}

describe("Suivi des apprenants (ADR-027 D5)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("montre chaque élève sous son pseudonyme, ce qu'il a fait, et mène à sa progression", async () => {
    platform();
    await renderAppAt("/academy/learners");

    const table = await screen.findByRole("table", { name: "Élèves et leur apprentissage" });
    const amira = within(table).getByRole("link", { name: "Amira" });
    expect(amira).toHaveAttribute("href", "/academy/learners/a1");
    expect(amira.closest("tr")).toHaveTextContent("6");
    const newcomer = within(table).getByText("Démo Élève 007").closest("tr");
    expect(newcomer).toHaveTextContent("Démonstration");
    expect(newcomer).toHaveTextContent("Rien encore");

    await userEvent.type(screen.getByLabelText("Rechercher un élève"), "amira");
    expect(within(table).queryByText("Démo Élève 007")).not.toBeInTheDocument();

    await userEvent.click(within(table).getByRole("link", { name: "Amira" }));
    expect(
      await screen.findByRole("heading", { level: 1, name: "Progression de Amira" }),
    ).toBeInTheDocument();
    // La vue de l'élève, dite pour le formateur
    expect(await screen.findByText("Cet élève n'a encore passé aucun quiz.")).toBeInTheDocument();
  });

  it("dit une erreur et propose de réessayer", async () => {
    platform({
      "GET /api/v1/learners": () =>
        jsonResponse(503, { status: 503, code: "UNAVAILABLE", detail: "Suivi indisponible." }),
    });
    await renderAppAt("/academy/learners");
    expect(await screen.findByText("Suivi indisponible.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Réessayer/ })).toBeInTheDocument();
  });
});
