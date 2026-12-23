import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useDaliPanelStore } from "@/features/dali/hooks/dali-panel-store";
import { getListCoursesQueryKey } from "@/shared/lib/api/generated/core-api";
import { academyHandlers, FAKE_COURSES, fakeProgress } from "@/test/fake-academy";
import {
  fakeAccount,
  INSTRUCTOR_PERMISSIONS,
  sessionHandlers,
  stubPlatform,
  TRADER_PERMISSIONS,
} from "@/test/fake-api";
import { createTestQueryClient, jsonResponse, renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });

function openAcademy(handlers = academyHandlers(), account = TRADER) {
  const fetchSpy = stubPlatform({ ...sessionHandlers(account), ...handlers });
  return { fetchSpy, rendered: renderAppAt("/academy") };
}

describe("Académie (FOR-01, FOR-02)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("place ensemble la leçon à reprendre et les parcours quand la progression arrive", async () => {
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(getListCoursesQueryKey(), {
      status: 200,
      data: FAKE_COURSES,
      headers: new Headers(),
    });
    let answerProgress: (response: Response) => void = () => undefined;
    const progress = new Promise<Response>((resolve) => {
      answerProgress = resolve;
    });
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...academyHandlers(),
      "GET /api/v1/me/learning-progress": () => progress,
    });
    await renderAppAt("/academy", queryClient);

    expect(
      await screen.findByRole("heading", { level: 1, name: "Académie Floorlight" }),
    ).toBeVisible();
    expect(screen.queryByRole("region", { name: "Mes parcours" })).toBeNull();

    answerProgress(jsonResponse(200, fakeProgress()));
    expect(await screen.findByRole("region", { name: "Mes parcours" })).toBeVisible();
    expect(screen.getByRole("list", { name: "Leçons du parcours Débutant" })).toBeVisible();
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
    // Un onglet par parcours (EXT-239 § 4.4) : seules les leçons de l'onglet ouvert sont montrées
    for (const course of ["Intermédiaire", "Avancé"]) {
      await userEvent.click(screen.getByRole("tab", { name: course }));
      const lessons = await screen.findByRole("list", { name: `Leçons du parcours ${course}` });
      expect(within(lessons).getAllByRole("listitem").length).toBeGreaterThanOrEqual(6);
    }
    // Comment apprendre ici (EXT-81) : les quatre gestes de chaque leçon
    const how = screen.getByRole("list", { name: "Les quatre gestes de chaque leçon" });
    expect(within(how).getAllByText(/^Étape \d sur 4$/)).toHaveLength(4);
    expect(how).toHaveTextContent("Manipuler le schéma");
  });

  it("donne un accès direct aux quatre fiches des classes d'actifs", async () => {
    openAcademy();

    await userEvent.click(await screen.findByText("Consulter les fiches des classes d’actifs"));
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

    await userEvent.click(await screen.findByText("Comparer ma progression par niveau"));
    const bar = await screen.findByRole("progressbar", {
      name: "Progression du parcours Débutant",
    });
    expect(bar).toHaveAttribute("aria-valuetext", "1 leçon validée sur 8");
    expect(screen.getByText("Meilleure évaluation : 8 sur 10, parcours validé")).toBeVisible();
    const lessons = screen.getByRole("list", { name: "Leçons du parcours Débutant" });
    expect(within(lessons).getAllByRole("listitem")[0]).toHaveTextContent("Validée");
    expect(within(lessons).getAllByRole("listitem")[1]).toHaveTextContent("À lire");
    // L'évaluation finale au bout des leçons du parcours ouvert ; déjà passée, elle se repasse (EXT-239 § 4.7)
    expect(
      screen.getByRole("link", { name: "Repasser l'évaluation du niveau Débutant" }),
    ).toHaveAttribute("href", "/academy/evaluations/debutant");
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
    // Le titre de la leçon est sur sa propre ligne, en grand, sous sa place (EXT-239 § 4.3)
    expect(start).toHaveTextContent("Parcours Débutant, leçon 1 sur 8");
    expect(within(start).getByText("Ce qui se passe sur un marché")).toBeVisible();
    expect(
      within(start).getByRole("link", { name: "Commencer la première leçon" }),
    ).toHaveAttribute("href", "/academy/lessons/la-salle-de-marche");
    // Chaque parcours a sa carte, nommée par son niveau (EXT-239 § 4.4)
    await userEvent.click(await screen.findByText("Comparer ma progression par niveau"));
    expect(screen.getByRole("heading", { level: 3, name: "Niveau Débutant" })).toBeVisible();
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
    // Ce qui reste, ce sont des leçons à valider par leur quiz (relecture EXT-239, itération 1)
    expect(next).toHaveTextContent("Il vous reste 7 leçons à valider dans ce parcours");
    expect(within(next).getByRole("link", { name: "Reprendre mon apprentissage" })).toBeVisible();
  });
});

describe("Académie : états, onglets et aide (EXT-239)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("dit « Validée », « Quiz à reprendre », « Lue » et « À lire » tels que le serveur les donne", async () => {
    const progress = fakeProgress();
    const beginner = progress.courses[0];
    const [first, second, third] = beginner?.lessons ?? [];
    if (
      beginner === undefined ||
      first === undefined ||
      second === undefined ||
      third === undefined
    ) {
      throw new Error("parcours absent");
    }
    beginner.passedCount = 1;
    beginner.readCount = 3;
    beginner.lessons[0] = {
      ...first,
      readAt: "2026-11-02T09:00:00Z",
      bestScore: 5,
      questionCount: 5,
      isPassed: true,
    };
    beginner.lessons[1] = {
      ...second,
      readAt: "2026-11-02T10:00:00Z",
      bestScore: 2,
      questionCount: 5,
      isPassed: false,
    };
    beginner.lessons[2] = { ...third, readAt: "2026-11-02T11:00:00Z" };
    openAcademy(academyHandlers(progress));

    const lessons = await screen.findByRole("list", { name: "Leçons du parcours Débutant" });
    const items = within(lessons).getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("Validée");
    expect(items[1]).toHaveTextContent("Quiz à reprendre");
    expect(items[2]).toHaveTextContent("Lue");
    expect(items[3]).toHaveTextContent("À lire");
    // Le marque-page de la leçon à reprendre dit les mêmes états, encoche par encoche
    const ribbon = screen.getByRole("list", { name: "Marque-page du parcours Débutant" });
    expect(within(ribbon).getAllByRole("listitem")[1]).toHaveTextContent(
      "quiz à reprendre, vous êtes ici",
    );
    // La somme de toute l'Académie, sans moyenne inventée
    // La progression générale, dans l'en-tête : la somme des parcours, sans moyenne inventée
    expect(screen.getByText(/^1 leçon validée sur 22$/)).toBeVisible();
  });

  it("ouvre l'onglet du parcours donné dans l'adresse, l'évaluation finale au bout de ses leçons", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...academyHandlers() });
    await renderAppAt("/academy?parcours=avance");

    expect(await screen.findByRole("tab", { name: "Avancé", selected: true })).toBeVisible();
    expect(screen.getByRole("list", { name: "Leçons du parcours Avancé" })).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Passer l'évaluation du niveau Avancé" }),
    ).toHaveAttribute("href", "/academy/evaluations/avance");
  });

  it("ouvre Dali depuis « Besoin d'une explication ? », et garde les autres espaces de la formation", async () => {
    openAcademy();

    const aside = await screen.findByRole("complementary", { name: "Aide et ressources" });
    await userEvent.click(within(aside).getByRole("button", { name: "Ouvrir Dali" }));
    expect(useDaliPanelStore.getState().isOpen).toBe(true);
    useDaliPanelStore.getState().setOpen(false);
    for (const [name, href] of [
      ["Scénarios de marché", "/academy/scenarios"],
      ["Stratégies avancées", "/academy/advanced-strategies"],
      ["Ma progression", "/academy/progress"],
    ]) {
      expect(within(aside).getByRole("link", { name })).toHaveAttribute("href", href);
    }
    // La Salle des jeux et l'Arène sont dans l'en-tête (EXT-239 § 4.2)
    expect(within(screen.getByRole("main")).getByRole("link", { name: "Arène" })).toHaveAttribute(
      "href",
      "/arena",
    );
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
