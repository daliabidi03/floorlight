import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  academyHandlers,
  EXERCISE_LESSON,
  FAKE_EXERCISE,
  FAKE_LESSONS,
  FAKE_QUIZZES,
  fakeGradedResult,
  fakeLesson,
  FIRST_ORDER_ANSWERS,
} from "@/test/fake-academy";
import {
  ANALYST_PERMISSIONS,
  fakeAccount,
  sentJson,
  sessionHandlers,
  stubPlatform,
  TRADER_PERMISSIONS,
} from "@/test/fake-api";
import { jsonResponse, renderAppAt, renderWithQueryClient } from "@/test/render";

import { LessonDiagram } from "./diagrams/LessonDiagram";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });

const ANALYST = fakeAccount({ roles: ["ANALYST"], permissions: ANALYST_PERMISSIONS });

function openLesson(slug: string, handlers = academyHandlers(), account = TRADER) {
  stubPlatform({ ...sessionHandlers(account), ...handlers });
  return renderAppAt(`/academy/lessons/${slug}`);
}

describe("Leçon de l'Académie (FOR-01, CTX-03)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("montre sa place dans le parcours, ce qu'on saura faire, ses sections et son exemple chiffré", async () => {
    await openLesson("passer-son-premier-ordre");

    expect(
      await screen.findByRole("heading", { level: 1, name: "Passer son premier ordre" }),
    ).toBeVisible();
    expect(screen.getByText("leçon 7 sur 8")).toBeVisible();
    expect(
      screen.getByText("Choisir entre un ordre au marché et un ordre à cours limité"),
    ).toBeVisible();
    expect(screen.getByRole("heading", { level: 2, name: "L'ordre à cours limité" })).toBeVisible();
    expect(
      screen.getByRole("complementary", { name: /^Exemple chiffré : Coca-Cola cote 71,23 USD/ }),
    ).toHaveTextContent("−1,73 %");
    expect(screen.getAllByText("À retenir :").length).toBeGreaterThanOrEqual(1);
    // Guidée pas à pas (EXT-81) : le plan, l'étape de chaque section, le schéma tôt
    const plan = screen.getByRole("navigation", { name: "Le plan de la leçon" });
    const links = within(plan).getAllByRole("link");
    expect(links[0]).toHaveTextContent("L'essentiel");
    expect(links[2]).toHaveTextContent("Le schéma à manipuler");
    expect(links[2]).toHaveAttribute("href", "#schema");
    expect(links.at(-1)).toHaveTextContent("À vous");
    // Chaque section porte son rang dans le plan, schéma compté
    const limit = screen.getByRole("region", { name: "L'ordre à cours limité" });
    const rank = links.findIndex((link) => link.textContent.includes("L'ordre à cours limité"));
    expect(limit).toHaveTextContent(`Étape ${String(rank + 1)} sur ${String(links.length)}`);
  });

  it("envoie essayer dans le simulateur et mène aux leçons voisines", async () => {
    await openLesson("passer-son-premier-ordre");

    expect(
      await screen.findByRole("link", { name: "Passer un ordre sur Coca-Cola" }),
    ).toHaveAttribute("href", "/trade?symbol=KO");
    const navigation = screen.getByRole("navigation", { name: "Parcours Débutant" });
    expect(
      within(navigation).getByRole("link", {
        name: "Leçon précédente Lire un prix : achat, vente et variation",
      }),
    ).toHaveAttribute("href", "/academy/lessons/lire-un-prix");
    expect(
      within(navigation).getByRole("link", { name: "Leçon suivante Suivre son portefeuille" }),
    ).toHaveAttribute("href", "/academy/lessons/suivre-son-portefeuille");
  });

  it("ne propose à l'analyste ni le Trader ni ses portefeuilles, qu'il n'ouvre pas (EXT-121)", async () => {
    await openLesson(EXERCISE_LESSON, academyHandlers(), ANALYST);

    expect(
      await screen.findByRole("heading", { level: 2, name: "Les mots de la leçon" }),
    ).toBeVisible();
    expect(
      screen.queryByRole("heading", { name: "Essayer dans le simulateur" }),
    ).not.toBeInTheDocument();
    expect(
      await screen.findByText(/Cet exercice se fait dans le simulateur de l'apprenant/),
    ).toBeVisible();
    expect(
      screen.queryByRole("link", { name: "Ouvrir mes portefeuilles" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Vérifier mon exercice" })).not.toBeInTheDocument();
  });

  it("au bout du parcours, ramène à l'Académie", async () => {
    await openLesson("suivre-son-portefeuille");

    const navigation = await screen.findByRole("navigation", { name: "Parcours Débutant" });
    expect(
      within(navigation).getByRole("link", { name: "Parcours terminé Retour à l'Académie" }),
    ).toHaveAttribute("href", "/academy");
  });

  it("explique chaque mot de la leçon par le glossaire central", async () => {
    await openLesson("stop-loss-et-take-profit");

    await userEvent.click(await screen.findByRole("button", { name: "C'est quoi : Stop-loss ?" }));

    expect(await screen.findByText(/^Exemple :/)).toBeVisible();
    // On lit déjà la leçon qui explique le stop-loss : la bulle ne la propose pas une seconde fois
    expect(
      screen.queryByRole("link", { name: "Apprendre dans l'Académie" }),
    ).not.toBeInTheDocument();
  });

  it("schéma : un curseur change le résultat, « Revenir à l'exemple » remet la leçon", async () => {
    await openLesson("passer-son-premier-ordre");

    const diagram = await screen.findByRole("region", { name: "Schéma interactif" });
    expect(diagram).toHaveTextContent("Attend dans le carnet");
    fireEvent.change(within(diagram).getByRole("slider", { name: "Prix maximal d'achat" }), {
      target: { value: "72" },
    });
    expect(diagram).toHaveTextContent("S'exécute tout de suite");
    await userEvent.click(within(diagram).getByRole("button", { name: "Revenir à l'exemple" }));
    expect(diagram).toHaveTextContent("Attend dans le carnet");
  });

  it("schéma de la fiche obligations : le prix tombe à 973,27 quand le taux passe à 6 %", async () => {
    await openLesson("fiche-obligations");

    const diagram = await screen.findByRole("region", { name: "Schéma interactif" });
    expect(diagram).toHaveTextContent("Au pair");
    fireEvent.change(within(diagram).getByRole("slider", { name: "Taux demandé par le marché" }), {
      target: { value: "6" },
    });
    expect(diagram).toHaveTextContent("973,27");
    expect(diagram).toHaveTextContent("Sous le pair");
  });

  it("une leçon inconnue dit qu'elle est introuvable et ramène aux parcours", async () => {
    await openLesson("lecon-inconnue", {
      ...academyHandlers(),
      "GET /api/v1/lessons/lecon-inconnue": () =>
        jsonResponse(404, {
          status: 404,
          code: "LESSON_NOT_FOUND",
          detail: "Cette leçon n'existe pas ou plus.",
        }),
    });

    expect(await screen.findByText("Leçon introuvable")).toBeVisible();
    expect(screen.getByRole("link", { name: "Voir les parcours" })).toHaveAttribute(
      "href",
      "/academy",
    );
  });

  it.each(Object.keys(FAKE_LESSONS))(
    "le schéma de « %s » s'affiche avec les valeurs de la leçon",
    (slug) => {
      stubPlatform({});
      const { container } = renderWithQueryClient(
        <MemoryRouter>
          <LessonDiagram diagram={fakeLesson(slug).diagram} />
        </MemoryRouter>,
      );

      const diagram = screen.getByRole("region", { name: "Schéma interactif" });
      expect(within(diagram).getAllByRole("slider").length).toBeGreaterThanOrEqual(1);
      expect(within(diagram).getByRole("button", { name: "Revenir à l'exemple" })).toBeDisabled();
      expect(container.textContent).not.toMatch(/NaN|Infinity|undefined/);
    },
  );
});

describe("Quiz d'une leçon (FOR-08) et lecture (FOR-07)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const SLUG = "passer-son-premier-ordre";

  function openWithQuiz() {
    const quiz = FAKE_QUIZZES[SLUG];
    if (quiz === undefined) {
      throw new Error("quiz absent du relevé");
    }
    const fetchSpy = stubPlatform({
      ...sessionHandlers(TRADER),
      ...academyHandlers(),
      [`POST /api/v1/lessons/${SLUG}/quiz/attempts`]: (init) =>
        jsonResponse(
          201,
          fakeGradedResult(
            quiz,
            (sentJson(init) as { answers: number[] }).answers,
            FIRST_ORDER_ANSWERS,
          ),
        ),
    });
    return { quiz, fetchSpy, rendered: renderAppAt(`/academy/lessons/${SLUG}`) };
  }

  it("ouvrir une leçon note sa lecture", async () => {
    const { fetchSpy } = openWithQuiz();

    await screen.findByRole("heading", { level: 1, name: "Passer son premier ordre" });
    await waitFor(() => {
      expect(
        fetchSpy.mock.calls.some(
          ([url, init]) => init?.method === "POST" && url.endsWith(`/lessons/${SLUG}/read`),
        ),
      ).toBe(true);
    });
  });

  it("n'envoie rien tant qu'une question reste sans réponse", async () => {
    const { fetchSpy } = openWithQuiz();
    const quizSection = await screen.findByRole("region", { name: "Quiz de la leçon" });

    await userEvent.click(
      await within(quizSection).findByRole("button", { name: "Vérifier mes réponses" }),
    );

    expect(within(quizSection).getByRole("alert")).toHaveTextContent(
      "Répondez à toutes les questions : 5 restent sans réponse.",
    );
    expect(fetchSpy.mock.calls.some(([url]) => url.includes("/quiz/attempts"))).toBe(false);
  });

  it("corrige les réponses : score, bonne réponse et explication de chaque question", async () => {
    const { quiz } = openWithQuiz();
    const quizSection = await screen.findByRole("region", { name: "Quiz de la leçon" });
    const groups = await within(quizSection).findAllByRole("group");
    for (const [index, group] of groups.entries()) {
      const question = quiz.questions[index];
      const answer = FIRST_ORDER_ANSWERS[index];
      if (question === undefined || answer === undefined) {
        throw new Error("question absente");
      }
      // Une erreur à la dernière question : 4 sur 5, la leçon est quand même validée
      const chosen = index === groups.length - 1 ? (answer + 1) % question.choices.length : answer;
      await userEvent.click(within(group).getByRole("radio", { name: question.choices[chosen] }));
    }
    await userEvent.click(
      within(quizSection).getByRole("button", { name: "Vérifier mes réponses" }),
    );

    expect(await within(quizSection).findByRole("status")).toHaveTextContent(
      "4 bonnes réponses sur 5 : réussi, la leçon est validée.",
    );
    expect(within(quizSection).getByText("Explication de la question 5.")).toBeVisible();
    expect(within(quizSection).getByText(/^Votre réponse :/)).toBeVisible();
    await userEvent.click(within(quizSection).getByRole("button", { name: "Recommencer le quiz" }));
    expect(
      within(quizSection).getByRole("button", { name: "Vérifier mes réponses" }),
    ).toBeVisible();
  });
});

describe("Exercices pratiques d'une leçon (FOR-03)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("donne la consigne, mène au simulateur et corrige avec une explication", async () => {
    const fetchSpy = stubPlatform({
      ...sessionHandlers(TRADER),
      ...academyHandlers(),
      [`POST /api/v1/exercises/${FAKE_EXERCISE.code}/checks`]: () =>
        jsonResponse(201, {
          exerciseCode: FAKE_EXERCISE.code,
          isPassed: false,
          explanation: "Aucun stop-loss en place : depuis un portefeuille, protégez une position.",
          checkedAt: "2026-11-02T10:00:00Z",
        }),
    });
    await renderAppAt(`/academy/lessons/${EXERCISE_LESSON}`);

    const section = await screen.findByRole("region", { name: "Exercices pratiques" });
    const card = await within(section).findByRole("listitem");
    expect(card).toHaveTextContent("Un stop-loss à −5 %");
    expect(card).toHaveTextContent("À faire");
    expect(within(card).getByRole("link", { name: "Ouvrir mes portefeuilles" })).toHaveAttribute(
      "href",
      "/portfolios",
    );
    await userEvent.click(within(card).getByRole("button", { name: "Vérifier mon exercice" }));

    expect(await within(card).findByRole("status")).toHaveTextContent("Aucun stop-loss en place");
    expect(
      fetchSpy.mock.calls.some(
        ([url, init]) =>
          init?.method === "POST" && url.endsWith(`/exercises/${FAKE_EXERCISE.code}/checks`),
      ),
    ).toBe(true);
  });

  it("une leçon sans exercice n'affiche pas la section", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...academyHandlers() });
    await renderAppAt("/academy/lessons/lire-un-prix");

    await screen.findByRole("region", { name: "Quiz de la leçon" });
    expect(screen.queryByRole("region", { name: "Exercices pratiques" })).not.toBeInTheDocument();
  });
});
