import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  type FakeHandler,
  fakeAccount,
  sentJson,
  sessionHandlers,
  stubPlatform,
} from "@/test/fake-api";
import { CATALOGUE, DRAFT_LESSON, LESSON_ENTRIES } from "@/test/fake-learning-content";
import { jsonResponse, renderAppAt } from "@/test/render";

const LESSON_ROUTE = "/api/v1/admin/learning-content/lessons/la-fourchette-en-seance";

function platform(handlers: Record<string, FakeHandler> = {}) {
  return stubPlatform({
    ...sessionHandlers(fakeAccount()),
    "GET /api/v1/admin/learning-content/lessons": () =>
      jsonResponse(200, { lessons: LESSON_ENTRIES }),
    "GET /api/v1/admin/learning-content/catalogue": () => jsonResponse(200, CATALOGUE),
    [`GET ${LESSON_ROUTE}`]: () => jsonResponse(200, DRAFT_LESSON),
    ...handlers,
  });
}

async function openEditor() {
  await renderAppAt("/admin/learning-content/lessons/la-fourchette-en-seance");
  await screen.findByRole("heading", { level: 1, name: "La fourchette, en séance" });
}

describe("Contenus pédagogiques : une leçon (ADM-03, ADR-027)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("montre le brouillon, son contenu relu, et dit pourquoi il ne se publie pas encore", async () => {
    platform({
      [`POST ${LESSON_ROUTE}/publish`]: () =>
        jsonResponse(400, {
          status: 400,
          code: "LESSON_QUIZ_TOO_SHORT",
          detail: "Une leçon publiée a un quiz d'au moins 5 questions ; celle-ci en a 2.",
        }),
    });
    await openEditor();
    expect(screen.getByText(/Avancé · rang 8 · Brouillon · version 2/)).toBeInTheDocument();
    const form = screen.getByRole("form", { name: "Contenu de la leçon" });
    expect(within(form).getByLabelText("Titre")).toHaveValue("La fourchette, en séance");
    expect(within(form).getByLabelText("Éléments (bloc 2 de la section 1)")).toHaveValue(
      "Achat au prix demandé\nVente au prix offert",
    );
    expect(within(form).getByLabelText("Valeur de départ : bid")).toHaveValue("99.5");
    // Un brouillon ne se montre pas aux élèves : pas de lien « Voir comme un élève »
    expect(screen.queryByRole("link", { name: "Voir comme un élève" })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Publier" }));
    expect(await screen.findByText(/celle-ci en a 2/)).toBeInTheDocument();
  });

  it("renvoie la version lue avec une modification", async () => {
    const fetchSpy = platform({
      [`PUT ${LESSON_ROUTE}`]: () => jsonResponse(200, { ...DRAFT_LESSON, version: 3 }),
    });
    await openEditor();
    const form = screen.getByRole("form", { name: "Contenu de la leçon" });
    await userEvent.clear(within(form).getByLabelText("Titre"));
    await userEvent.type(within(form).getByLabelText("Titre"), "La fourchette, revue");
    await userEvent.click(within(form).getByRole("button", { name: "Enregistrer la leçon" }));

    await waitFor(() => {
      const call = fetchSpy.mock.calls.find(([, init]) => init?.method === "PUT");
      expect(sentJson(call?.[1])).toMatchObject({
        version: 2,
        lesson: {
          title: "La fourchette, revue",
          diagram: { currency: "TND", parameters: { bid: 99.5, ask: 100.5, quantity: 10 } },
        },
      });
    });
  });

  it("le quiz : les questions posées, les retirées gardées, une question ajoutée", async () => {
    const fetchSpy = platform({
      [`POST ${LESSON_ROUTE}/questions`]: () => jsonResponse(201, DRAFT_LESSON),
    });
    await openEditor();
    await userEvent.click(screen.getByRole("tab", { name: "Quiz (2)" }));

    expect(screen.getByRole("list", { name: "Questions posées" }).children).toHaveLength(2);
    expect(screen.getByText(/Questions retirées \(1\)/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Ajouter une question" }));
    const dialog = screen.getByRole("dialog", { name: "Ajouter une question" });
    await userEvent.type(within(dialog).getByLabelText("Énoncé"), "Où se lit la fourchette ?");
    await userEvent.type(within(dialog).getByLabelText("Réponse 1"), "Dans le carnet d'ordres");
    await userEvent.type(within(dialog).getByLabelText("Réponse 2"), "Dans la presse");
    await userEvent.type(within(dialog).getByLabelText("Réponse 3"), "Nulle part");
    await userEvent.click(within(dialog).getByLabelText("La réponse 1 est la bonne"));
    await userEvent.type(
      within(dialog).getByLabelText("Explication de la bonne réponse"),
      "Le carnet montre le meilleur prix d'achat et de vente.",
    );
    await userEvent.click(within(dialog).getByRole("button", { name: "Ajouter la question" }));

    await waitFor(() => {
      const call = fetchSpy.mock.calls.find(([input]) => input.endsWith("/questions"));
      expect(sentJson(call?.[1])).toEqual({
        prompt: "Où se lit la fourchette ?",
        choices: ["Dans le carnet d'ordres", "Dans la presse", "Nulle part"],
        answerIndex: 0,
        explanation: "Le carnet montre le meilleur prix d'achat et de vente.",
      });
    });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("un exercice : une vérification du catalogue et ses seuils, refus expliqué", async () => {
    const fetchSpy = platform({
      [`POST ${LESSON_ROUTE}/exercises`]: () =>
        jsonResponse(400, {
          status: 400,
          code: "EXERCISE_INVALID",
          detail: "stop-loss : le minimum doit rester sous le maximum",
        }),
    });
    await openEditor();
    await userEvent.click(screen.getByRole("tab", { name: "Exercices (0)" }));
    await userEvent.click(screen.getByRole("button", { name: "Ajouter un exercice" }));
    const dialog = screen.getByRole("dialog", { name: "Ajouter un exercice" });
    await userEvent.type(within(dialog).getByLabelText("Titre"), "Un stop-loss");
    await userEvent.type(within(dialog).getByLabelText("Consigne"), "Posez un stop-loss.");
    await userEvent.selectOptions(
      within(dialog).getByLabelText("Ce qui est vérifié"),
      "STOP_LOSS_BETWEEN",
    );
    await userEvent.type(within(dialog).getByLabelText("Seuil : minPercent"), "6");
    await userEvent.type(within(dialog).getByLabelText("Seuil : maxPercent"), "4");
    await userEvent.click(within(dialog).getByRole("button", { name: "Ajouter l'exercice" }));

    expect(
      await within(dialog).findByText("stop-loss : le minimum doit rester sous le maximum"),
    ).toBeInTheDocument();
    const call = fetchSpy.mock.calls.find(([input]) => input.endsWith("/exercises"));
    expect(sentJson(call?.[1])).toMatchObject({
      check: "STOP_LOSS_BETWEEN",
      parameters: { minPercent: 6, maxPercent: 4 },
    });
  });
});
