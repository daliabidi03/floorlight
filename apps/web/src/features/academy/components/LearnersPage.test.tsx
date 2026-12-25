import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type {
  ClassroomOverviewResponse,
  LearnerResponse,
} from "@/shared/lib/api/generated/core-api";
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

/** Les indicateurs de la classe, tels que core-api les calcule (`/learners/overview`). */
const OVERVIEW: ClassroomOverviewResponse = {
  learnerCount: 2,
  activeLearnerCount: 1,
  activeWindowDays: 7,
  strugglingFailedQuizzes: 3,
  courses: [],
  struggling: [
    {
      userId: "a1",
      displayName: "Amira",
      failedQuizCount: 3,
      lastActivityAt: AMIRA.lastActivityAt,
    },
  ],
};

function platform(handlers: Record<string, FakeHandler> = {}) {
  return stubPlatform({
    ...sessionHandlers(fakeAccount({ roles: ["INSTRUCTOR"] })),
    "GET /api/v1/homework": () => jsonResponse(200, { homework: [] }),
    "GET /api/v1/learners": () => jsonResponse(200, { learners: [AMIRA, NEWCOMER] }),
    "GET /api/v1/learners/overview": () => jsonResponse(200, OVERVIEW),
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

    const table = await screen.findByRole("table", { name: "Apprenants et leur apprentissage" });
    const amira = within(table).getByRole("link", { name: "Amira" });
    expect(amira).toHaveAttribute("href", "/academy/learners/a1");
    expect(amira.closest("tr")).toHaveTextContent("6");
    const newcomer = within(table).getByText("Démo Élève 007").closest("tr");
    expect(newcomer).toHaveTextContent("Démonstration");
    expect(newcomer).toHaveTextContent("Rien encore");

    // Libellé de la demande (EXT-239 § 7.4) : « Rechercher un apprenant »
    await userEvent.type(screen.getByLabelText("Rechercher un apprenant"), "amira");
    expect(within(table).queryByText("Démo Élève 007")).not.toBeInTheDocument();

    await userEvent.click(within(table).getByRole("link", { name: "Amira" }));
    expect(
      await screen.findByRole("heading", { level: 1, name: "Progression de Amira" }),
    ).toBeInTheDocument();
    // La vue de l'élève, dite pour le formateur
    expect(await screen.findByText("Cet élève n'a encore passé aucun quiz.")).toBeInTheDocument();
  });

  it("laisse les comptes de démonstration et d'essai de côté, sauf demande gardée dans l'adresse (EXT-242)", async () => {
    platform();
    const { router } = await renderAppAt("/academy/learners");
    const user = userEvent.setup();

    const trials = await screen.findByRole("button", {
      name: "Inclure les démos et essais",
    });
    expect(trials).toHaveAttribute("aria-pressed", "false");
    await user.click(trials);

    expect(trials).toHaveAttribute("aria-pressed", "true");
    expect(router.state.location.search).toContain("comptes=tous");
  });

  it("sans apprenant, le dit en une ligne avec le mot du formateur, pas « client » (EXT-242)", async () => {
    platform({ "GET /api/v1/learners": () => jsonResponse(200, { learners: [] }) });
    await renderAppAt("/academy/learners");

    expect(await screen.findByText("Chaque apprenant inscrit apparaît ici.")).toBeInTheDocument();
    expect(screen.queryByText(/client inscrit/)).toBeNull();
  });

  it("mène d'un indicateur à la liste des apprenants qu'il compte (EXT-250)", async () => {
    platform();
    await renderAppAt("/academy/learners");
    const table = await screen.findByRole("table", { name: "Apprenants et leur apprentissage" });

    await userEvent.click(
      await screen.findByRole("button", { name: "Voir la liste : En difficulté" }),
    );

    expect(within(table).getByRole("link", { name: "Amira" })).toBeInTheDocument();
    expect(within(table).queryByText("Démo Élève 007")).not.toBeInTheDocument();
  });

  it("montre les indicateurs de core-api, filtre par activité, compte les résultats et exporte (EXT-239 § 7)", async () => {
    platform();
    await renderAppAt("/academy/learners");

    const classroom = await screen.findByRole("region", { name: "La classe en un coup d'œil" });
    expect(await within(classroom).findByText("En difficulté")).toBeVisible();
    // La définition unique d'un client actif, celle des statistiques (EXT-242)
    expect(classroom).toHaveTextContent("connexion, action ou leçon ces 7 derniers jours");
    expect(classroom).toHaveTextContent("au moins 3 quiz tentés sans réussite");
    // Le total, dans l'en-tête ; l'export, action de l'en-tête
    expect(screen.getByText("2 apprenants")).toBeVisible();
    const table = await screen.findByRole("table", { name: "Apprenants et leur apprentissage" });
    expect(within(table).getByText("En difficulté")).toBeVisible();
    expect(
      // La phrase dit que les démos et les essais sont exclus (jury, EXT-242)
      screen.getByText(
        /^2 apprenants affichés, hors démos et essais, le plus récemment actif en tête/,
      ),
    ).toBeVisible();
    // Le filtre « En difficulté » vient de la liste de core-api ; le compte suit, et se réinitialise
    await userEvent.click(screen.getByRole("radio", { name: "En difficulté" }));
    expect(screen.getByText(/^1 apprenant affiché sur 2/)).toBeVisible();
    expect(within(table).queryByText("Démo Élève 007")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Réinitialiser" }));
    expect(screen.getByText(/^2 apprenants affichés/)).toBeVisible();
    expect(screen.getByRole("button", { name: "Exporter en CSV" })).toBeEnabled();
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
