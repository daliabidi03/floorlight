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

function platform(handlers: Record<string, FakeHandler> = {}) {
  return stubPlatform({
    ...sessionHandlers(fakeAccount()),
    "GET /api/v1/admin/learning-content/lessons": () =>
      jsonResponse(200, { lessons: LESSON_ENTRIES }),
    "GET /api/v1/admin/learning-content/catalogue": () => jsonResponse(200, CATALOGUE),
    ...handlers,
  });
}

describe("Contenus pédagogiques : la liste (ADM-03, ADR-027)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("montre les parcours, puis chaque leçon avec son état et son quiz", async () => {
    platform();
    await renderAppAt("/admin/learning-content");

    const courses = await screen.findByRole("region", { name: "Parcours" });
    await userEvent.click(within(courses).getByRole("button", { name: "C'est quoi : Avancé" }));
    expect(await screen.findByText("Options, couverture, stratégies.")).toBeVisible();
    await userEvent.keyboard("{Escape}");
    const table = screen.getByRole("table", { name: "Leçons de l'Académie" });
    const draft = within(table).getByRole("link", { name: "La fourchette, en séance" });
    expect(draft).toHaveAttribute(
      "href",
      "/admin/learning-content/lessons/la-fourchette-en-seance",
    );
    // Un brouillon sous le minimum de FOR-08 dit ce qu'il lui manque pour être publié
    expect(draft.closest("tr")).toHaveTextContent("Brouillon");
    expect(draft.closest("tr")).toHaveTextContent("2 (5 pour publier)");
    expect(within(table).getByText("Une ancienne leçon").closest("tr")).toHaveTextContent(
      "Archivée",
    );
    // La version sous la date, sans point en tête (jury d'EXT-242)
    expect(within(draft.closest("tr") as HTMLElement).getByText("version 1")).toBeInTheDocument();
    expect(draft.closest("tr")).not.toHaveTextContent("· version");
  });

  it("cherche sans accents et filtre par état", async () => {
    platform();
    await renderAppAt("/admin/learning-content");
    const table = await screen.findByRole("table", { name: "Leçons de l'Académie" });

    await userEvent.type(screen.getByLabelText("Rechercher une leçon"), "seance");
    expect(within(table).getByText("La fourchette, en séance")).toBeInTheDocument();
    expect(within(table).queryByText("Lire un prix")).not.toBeInTheDocument();

    await userEvent.clear(screen.getByLabelText("Rechercher une leçon"));
    await userEvent.selectOptions(screen.getByLabelText("État"), "ARCHIVED");
    expect(screen.getByText("Une ancienne leçon")).toBeInTheDocument();
    expect(screen.queryByText("Lire un prix")).not.toBeInTheDocument();
  });

  it("monte une leçon au clavier, et dit un refus du serveur", async () => {
    const fetchSpy = platform({
      "POST /api/v1/admin/learning-content/lessons/la-salle-de-marche/move": () =>
        jsonResponse(400, {
          status: 400,
          code: "LESSON_AT_EDGE",
          detail: "Cette leçon est déjà la première du parcours.",
        }),
      "POST /api/v1/admin/learning-content/lessons/lire-un-prix/move": () =>
        jsonResponse(200, { lessons: LESSON_ENTRIES }),
    });
    await renderAppAt("/admin/learning-content");
    await screen.findByRole("table", { name: "Leçons de l'Académie" });

    await userEvent.click(screen.getByRole("button", { name: "Monter « Lire un prix »" }));
    await waitFor(() => {
      const call = fetchSpy.mock.calls.find(([input]) => input.includes("lire-un-prix/move"));
      expect(sentJson(call?.[1])).toEqual({ direction: "UP" });
    });
    await userEvent.click(screen.getByRole("button", { name: "Monter « La salle de marché »" }));
    expect(
      await screen.findByText("Cette leçon est déjà la première du parcours."),
    ).toBeInTheDocument();
  });

  it("dit une erreur de chargement et propose de réessayer", async () => {
    platform({
      "GET /api/v1/admin/learning-content/lessons": () =>
        jsonResponse(503, { status: 503, code: "UNAVAILABLE", detail: "Indisponible." }),
    });
    await renderAppAt("/admin/learning-content");
    expect(await screen.findByText("Les contenus ne se sont pas chargés.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Réessayer/ })).toBeInTheDocument();
  });

  it("écrit une nouvelle leçon : le formulaire envoie ce que le serveur vérifie", async () => {
    const fetchSpy = platform({
      "POST /api/v1/admin/learning-content/lessons": () => jsonResponse(201, DRAFT_LESSON),
      "GET /api/v1/admin/learning-content/lessons/la-fourchette-en-seance": () =>
        jsonResponse(200, DRAFT_LESSON),
    });
    await renderAppAt("/admin/learning-content/new-lesson");
    const form = await screen.findByRole("form", { name: "Contenu de la leçon" });

    await userEvent.selectOptions(within(form).getByLabelText("Parcours"), "ADVANCED");
    await userEvent.type(within(form).getByLabelText("Titre"), "La fourchette, en séance");
    await userEvent.type(within(form).getByLabelText("Résumé"), "Lire la fourchette.");
    await userEvent.type(
      within(form).getByLabelText("Compétences"),
      "Lire la fourchette\nLa payer",
    );
    await userEvent.type(within(form).getByRole("combobox", { name: "Mots du glossaire" }), "call");
    await userEvent.keyboard("{Enter}");
    await userEvent.type(within(form).getByLabelText("Intertitre de la section 1"), "L'essentiel");
    await userEvent.type(
      within(form).getByLabelText("Texte du bloc 1 de la section 1"),
      "Le prix d'achat est au-dessus.",
    );
    await userEvent.selectOptions(within(form).getByLabelText("Schéma"), "BID_ASK_SPREAD");
    await userEvent.type(within(form).getByLabelText("Légende"), "Une fourchette");
    await userEvent.type(within(form).getByLabelText("Valeur de départ : bid"), "99,5");
    await userEvent.type(within(form).getByLabelText("Valeur de départ : ask"), "100.5");
    await userEvent.type(within(form).getByLabelText("Valeur de départ : quantity"), "10");
    await userEvent.click(within(form).getByRole("button", { name: "Créer le brouillon" }));

    await waitFor(() => {
      const call = fetchSpy.mock.calls.find(
        ([input, init]) => input.endsWith("/learning-content/lessons") && init?.method === "POST",
      );
      expect(sentJson(call?.[1])).toMatchObject({
        level: "ADVANCED",
        lesson: {
          title: "La fourchette, en séance",
          skills: ["Lire la fourchette", "La payer"],
          sections: [
            {
              heading: "L'essentiel",
              blocks: [{ kind: "PARAGRAPH", text: "Le prix d'achat est au-dessus.", items: [] }],
            },
          ],
          diagram: {
            type: "BID_ASK_SPREAD",
            caption: "Une fourchette",
            parameters: { bid: 99.5, ask: 100.5, quantity: 10 },
          },
          simulatorLink: { path: "/trade" },
        },
      });
    });
    // Créée, la leçon s'ouvre dans l'éditeur
    expect(
      await screen.findByRole("heading", { level: 1, name: "La fourchette, en séance" }),
    ).toBeInTheDocument();
  });
});
