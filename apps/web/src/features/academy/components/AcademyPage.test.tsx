import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { academyHandlers, FAKE_COURSES, fakeProgress } from "@/test/fake-academy";
import {
  fakeAccount,
  INSTRUCTOR_PERMISSIONS,
  sessionHandlers,
  stubPlatform,
  TRADER_PERMISSIONS,
} from "@/test/fake-api";
import { jsonResponse, renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });

function openAcademy(handlers = academyHandlers(), account = TRADER) {
  const fetchSpy = stubPlatform({ ...sessionHandlers(account), ...handlers });
  return { fetchSpy, rendered: renderAppAt("/academy") };
}

describe("Académie (FOR-01, FOR-02)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("présente les trois parcours, leurs leçons dans l'ordre, chacune un lien", async () => {
    openAcademy();

    expect(
      await screen.findByRole("heading", { level: 1, name: "Académie Floorlight" }),
    ).toBeVisible();
    const beginner = await screen.findByRole("list", { name: "Leçons du parcours Débutant" });
    expect(within(beginner).getAllByRole("listitem")).toHaveLength(8);
    expect(
      within(beginner).getByRole("link", { name: "Ce qui se passe sur un marché" }),
    ).toHaveAttribute("href", "/academy/lessons/la-salle-de-marche");
    for (const course of ["Intermédiaire", "Avancé"]) {
      const lessons = screen.getByRole("list", { name: `Leçons du parcours ${course}` });
      expect(within(lessons).getAllByRole("listitem").length).toBeGreaterThanOrEqual(6);
    }
    // Comment apprendre ici (EXT-81) : les quatre gestes de chaque leçon
    const how = screen.getByRole("list", { name: "Les quatre gestes de chaque leçon" });
    expect(within(how).getAllByText(/^Étape \d sur 4$/)).toHaveLength(4);
    expect(how).toHaveTextContent("Manipuler le schéma");
  });

  it("donne un accès direct aux quatre fiches des classes d'actifs", async () => {
    openAcademy();

    const sheets = await screen.findByRole("region", { name: "Fiches des classes d'actifs" });
    const links = within(sheets).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/academy/lessons/fiche-actions",
      "/academy/lessons/fiche-obligations",
      "/academy/lessons/fiche-matieres-premieres",
      "/academy/lessons/fiche-devises",
    ]);
    expect(within(sheets).getByText("Obligations")).toBeVisible();
  });

  it("dit que la plateforme ne répond pas et propose de réessayer", async () => {
    const { fetchSpy } = openAcademy({
      "GET /api/v1/courses": () =>
        jsonResponse(503, {
          status: 503,
          code: "UNAVAILABLE",
          detail: "La plateforme ne répond pas.",
        }),
    });

    await userEvent.click(await screen.findByRole("button", { name: /Réessayer/ }));

    const calls = fetchSpy.mock.calls.filter(([url]) => url.endsWith("/api/v1/courses"));
    expect(calls.length).toBeGreaterThanOrEqual(2);
  });

  it("dit quand aucun parcours n'est encore publié", async () => {
    openAcademy({ "GET /api/v1/courses": () => jsonResponse(200, { courses: [] }) });

    expect(await screen.findByText("Aucun parcours pour l'instant")).toBeVisible();
  });

  it("montre ma progression dans chaque parcours et mène à l'évaluation finale", async () => {
    const progress = fakeProgress();
    const beginner = progress.courses[0];
    const firstLesson = beginner?.lessons[0];
    if (beginner === undefined || firstLesson === undefined) {
      throw new Error("parcours absent");
    }
    beginner.passedCount = 1;
    beginner.readCount = 2;
    beginner.lessons[0] = {
      ...firstLesson,
      readAt: "2026-11-02T09:00:00Z",
      bestScore: 5,
      questionCount: 5,
      isPassed: true,
    };
    beginner.evaluation = { bestScore: 8, questionCount: 10, isPassed: true };
    openAcademy(academyHandlers(progress));

    const bar = await screen.findByRole("progressbar", {
      name: "Progression du parcours Débutant",
    });
    expect(bar).toHaveAttribute("aria-valuetext", "1 leçon validée sur 8");
    expect(screen.getByText("Meilleure évaluation : 8 sur 10, parcours validé")).toBeVisible();
    const lessons = screen.getByRole("list", { name: "Leçons du parcours Débutant" });
    expect(within(lessons).getAllByRole("listitem")[0]).toHaveTextContent("Validée");
    expect(within(lessons).getAllByRole("listitem")[1]).toHaveTextContent("À lire");
    expect(screen.getAllByRole("link", { name: "Évaluation finale" })[0]).toHaveAttribute(
      "href",
      "/academy/evaluations/debutant",
    );
    expect(screen.getByRole("link", { name: "Ma progression" })).toHaveAttribute(
      "href",
      "/academy/progress",
    );
    expect(FAKE_COURSES.courses).toHaveLength(3);
  });

  it("un nouveau venu sait par où commencer, et combien de temps prend le premier parcours (EXT-31)", async () => {
    openAcademy();

    const start = await screen.findByRole("region", {
      name: "Nouveau ici ? Commencez par le début",
    });
    expect(start).toHaveTextContent(
      "Parcours Débutant, leçon 1 sur 8 : Ce qui se passe sur un marché",
    );
    expect(
      within(start).getByRole("link", { name: "Commencer la première leçon" }),
    ).toHaveAttribute("href", "/academy/lessons/la-salle-de-marche");
    expect(screen.getAllByText("Niveau Débutant")[0]).toBeVisible();
  });

  it("conseille la prochaine leçon non validée, d'après la progression réelle (EXT-31)", async () => {
    const progress = fakeProgress();
    const beginner = progress.courses[0];
    const firstLesson = beginner?.lessons[0];
    if (beginner === undefined || firstLesson === undefined) {
      throw new Error("parcours absent");
    }
    beginner.passedCount = 1;
    beginner.lessons[0] = { ...firstLesson, isPassed: true };
    openAcademy(academyHandlers(progress));

    const next = await screen.findByRole("region", { name: "Votre prochaine étape" });
    expect(next).toHaveTextContent("leçon 2 sur 8");
    expect(next).toHaveTextContent("Il vous reste 7 leçons dans ce parcours");
    expect(within(next).getByRole("link", { name: "Reprendre" })).toBeVisible();
  });
});

describe("Académie selon le rôle (EXT-121)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("envoie l'apprenant à la Salle des jeux, pas le formateur, qui ne joue pas", async () => {
    openAcademy();
    const page = await screen.findByRole("main");
    expect(await within(page).findByRole("link", { name: "Salle des jeux" })).toHaveAttribute(
      "href",
      "/game-room",
    );
  });

  it("ne montre pas la Salle des jeux au formateur", async () => {
    openAcademy(
      academyHandlers(),
      fakeAccount({ roles: ["INSTRUCTOR"], permissions: INSTRUCTOR_PERMISSIONS }),
    );
    expect(
      await screen.findByRole("heading", { level: 1, name: "Académie Floorlight" }),
    ).toBeVisible();
    const page = screen.getByRole("main");
    expect(within(page).getByRole("link", { name: "Scénarios de marché" })).toBeVisible();
    // Ni dans la page ni dans le menu
    expect(screen.queryByRole("link", { name: "Salle des jeux" })).not.toBeInTheDocument();
  });
});
