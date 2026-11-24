import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { DaliAnswerResponse } from "@/shared/lib/api/generated/core-api";
import {
  type FakeHandler,
  fakeAccount,
  sentJson,
  sessionHandlers,
  stubPlatform,
  TRADER_PERMISSIONS,
} from "@/test/fake-api";
import { jsonResponse, renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });
const DISCLAIMER = "Dali explique le site ; il ne donne jamais de conseil en investissement.";
const CONVERSATION_ID = "11111111-2222-3333-4444-555555555555";

interface SentQuestion {
  question: string;
  page?: string;
  history?: { question: string; answerSource?: string | null }[];
}

/** La réponse telle que le flux la rend (EXT-117) : « il cherche », puis la réponse vérifiée. */
function streamResponse(answer: DaliAnswerResponse): Response {
  const events =
    `event:progress\ndata:${JSON.stringify({ stage: "SEARCHING", readings: [] })}\n\n` +
    `event:answer\ndata:${JSON.stringify(answer)}\n\n`;
  return new Response(events, { status: 200, headers: { "Content-Type": "text/event-stream" } });
}

function replyOf(overrides: Partial<DaliAnswerResponse>): DaliAnswerResponse {
  return {
    kind: "UNKNOWN",
    language: "fr",
    message: "Je ne sais pas répondre avec les contenus du site.",
    answer: null,
    related: [],
    options: [],
    action: null,
    engine: "SEARCH",
    disclaimer: DISCLAIMER,
    conversationId: CONVERSATION_ID,
    ...overrides,
  };
}

const VAR_REPLY = replyOf({
  kind: "ANSWER",
  message: "La perte qu'on ne dépasse qu'une fois sur vingt.",
  answer: {
    id: "glossary:value-at-risk",
    kind: "GLOSSARY",
    title: "VaR (Value at Risk)",
    text: "La perte qu'on ne dépasse qu'une fois sur vingt. Exemple : …",
    link: "/academy/lessons/la-var",
    source: "Le glossaire",
  },
  related: [
    {
      id: "formula:F-RSK-02",
      kind: "FORMULA",
      title: "F-RSK-02 — VaR historique",
      text: "…",
      link: "",
      source: "docs/formules.md, fiche F-RSK-02",
    },
  ],
  action: { label: "Ouvrir la page", link: "/academy/lessons/la-var" },
});

function reply(sent: SentQuestion): DaliAnswerResponse {
  if (sent.question.includes("acheter")) {
    return replyOf({
      kind: "NO_ADVICE",
      message: "Je ne donne pas de conseil d'achat, de vente ou de placement.",
    });
  }
  if (sent.question.includes("VaR")) {
    return VAR_REPLY;
  }
  if (sent.question === "risque") {
    return replyOf({
      kind: "CLARIFY",
      message: "Votre question peut viser plusieurs choses. Laquelle ?",
      options: [
        { label: "Feu de risque", question: "C'est quoi « Feu de risque » ?" },
        { label: "Coût du risque", question: "C'est quoi « Coût du risque » ?" },
      ],
    });
  }
  if (sent.question.startsWith("kifech")) {
    return replyOf({
      kind: "ANSWER",
      language: "derja",
      message: "Men Floorlight (bel français) : 1. Choisissez le portefeuille et l'instrument.",
      answer: {
        id: "guide:5",
        kind: "GUIDE",
        title: "Passer un ordre",
        text: "1. Choisissez le portefeuille et l'instrument.",
        link: "/trade",
        source: "Guide de l'utilisateur, § 5",
      },
      engine: "MODEL",
    });
  }
  if (sent.question === "what is an ETF") {
    return replyOf({
      kind: "GENERAL",
      language: "en",
      message: "An ETF is a fund whose shares trade on an exchange like a stock.",
      engine: "MODEL",
    });
  }
  if (sent.question === "merci") {
    return replyOf({
      kind: "GREETING",
      message: "Avec plaisir ! Posez-moi une autre question quand vous voulez.",
      engine: "MODEL",
    });
  }
  return replyOf({});
}

async function openDali(path = "/dashboard") {
  await renderAppAt(path);
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: "Demander à Dali" }));
  const panel = await screen.findByRole("dialog", { name: "Dali, l'assistant du site" });
  const ask = async (question: string) => {
    await user.type(within(panel).getByLabelText("Votre question à Dali"), question);
    await user.click(within(panel).getByRole("button", { name: "Demander" }));
  };
  return { user, panel, ask };
}

describe("Dali, l'assistant du site (EXT-84, EXT-103)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function stubDali() {
    const asked = vi.fn<FakeHandler>((init) =>
      streamResponse(reply(sentJson(init) as SentQuestion)),
    );
    stubPlatform({ ...sessionHandlers(TRADER), "POST /api/v1/dali/questions/stream": asked });
    return asked;
  }

  it("répond court d'abord, puis le passage, la source et l'écran à ouvrir ; dit quand il ne sait pas ; ne conseille jamais", async () => {
    stubDali();
    const { panel, ask } = await openDali();

    await ask("C'est quoi la VaR ?");
    expect(
      await within(panel).findByText("La perte qu'on ne dépasse qu'une fois sur vingt."),
    ).toBeVisible();
    expect(within(panel).getByText("Lire le passage : VaR (Value at Risk)")).toBeVisible();
    expect(within(panel).getByRole("link", { name: "Source : Le glossaire" })).toHaveAttribute(
      "href",
      "/academy/lessons/la-var",
    );
    expect(within(panel).getByRole("link", { name: "Ouvrir la page" })).toHaveAttribute(
      "href",
      "/academy/lessons/la-var",
    );
    expect(within(panel).getByText(/docs\/formules\.md, fiche F-RSK-02/)).toBeVisible();

    await ask("Dois-je acheter Coca-Cola ?");
    expect(await within(panel).findByText(/Je ne donne pas de conseil/)).toBeVisible();

    await ask("La capitale du Pérou ?");
    expect(await within(panel).findByText(/^Je ne sais pas/)).toBeVisible();
  });

  it("envoie la page ouverte et les questions précédentes", async () => {
    const asked = stubDali();
    const { panel, ask } = await openDali("/portfolios");

    await ask("C'est quoi la VaR ?");
    await within(panel).findByText("Lire le passage : VaR (Value at Risk)");
    await ask("et le put ?");

    await waitFor(() => {
      expect(asked).toHaveBeenCalledTimes(2);
    });
    const second = sentJson(asked.mock.calls[1]?.[0]) as SentQuestion;
    expect(second.page).toBe("/portfolios");
    // La source de la réponse précédente part par son identifiant, jamais par son texte (ADR-078)
    expect(second.history).toEqual([
      { question: "C'est quoi la VaR ?", answerSource: "glossary:value-at-risk" },
    ]);
  });

  it("propose les sens d'une question ambiguë, et pose celui qu'on choisit", async () => {
    const asked = stubDali();
    const { user, panel, ask } = await openDali();

    await ask("risque");
    const choices = await within(panel).findByRole("list", { name: "Préciser la question" });
    await user.click(within(choices).getByRole("button", { name: "Coût du risque" }));

    await waitFor(() => {
      expect(asked).toHaveBeenCalledTimes(2);
    });
    expect((sentJson(asked.mock.calls[1]?.[0]) as SentQuestion).question).toBe(
      "C'est quoi « Coût du risque » ?",
    );
  });

  it("dit la langue de la réponse et quand un modèle l'a reformulée", async () => {
    stubDali();
    const { panel, ask } = await openDali();

    await ask("kifech n3adi ordre");

    const message = await within(panel).findByText(/^Men Floorlight/);
    expect(message).toHaveAttribute("lang", "aeb-Latn");
    expect(within(panel).getByText(/Reformulé par un modèle de langue/)).toBeVisible();
  });

  it("marque une réponse générale, sans source du site, et dit ce qu'a écrit le modèle", async () => {
    stubDali();
    const { panel, ask } = await openDali();

    await ask("what is an ETF");
    expect(await within(panel).findByText("Réponse générale, sans source du site")).toBeVisible();
    expect(within(panel).queryByText(/Source :/)).toBeNull();
    expect(within(panel).queryByText(/à partir de la source citée/)).toBeNull();

    await ask("merci");
    expect(await within(panel).findByText(/^Avec plaisir/)).toBeVisible();
    expect(within(panel).getByText("Écrit par un modèle de langue.")).toBeVisible();
  });
});

describe("Mes conversations avec Dali (EXT-116)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const SUMMARY = {
    id: CONVERSATION_ID,
    title: "C'est quoi la VaR ?",
    createdAt: "2026-11-14T20:00:00Z",
    updatedAt: "2026-11-14T20:05:00Z",
    exchangeCount: 1,
  };

  function stubHistory(conversations = [SUMMARY]) {
    const asked = vi.fn<FakeHandler>((init) =>
      streamResponse(reply(sentJson(init) as SentQuestion)),
    );
    const renamed = vi.fn<FakeHandler>((init) =>
      jsonResponse(200, { ...SUMMARY, title: (sentJson(init) as { title: string }).title }),
    );
    const deleted = vi.fn<FakeHandler>(() => new Response(null, { status: 204 }));
    stubPlatform({
      ...sessionHandlers(TRADER),
      "POST /api/v1/dali/questions/stream": asked,
      "GET /api/v1/dali/conversations": () => jsonResponse(200, conversations),
      [`GET /api/v1/dali/conversations/${CONVERSATION_ID}`]: () =>
        jsonResponse(200, {
          conversation: SUMMARY,
          exchanges: [
            {
              position: 1,
              question: "C'est quoi la VaR ?",
              answer: VAR_REPLY,
              askedAt: "2026-11-14T20:00:00Z",
            },
          ],
        }),
      [`PATCH /api/v1/dali/conversations/${CONVERSATION_ID}`]: renamed,
      [`DELETE /api/v1/dali/conversations/${CONVERSATION_ID}`]: deleted,
    });
    return { asked, renamed, deleted };
  }

  it("poursuit la même conversation : la question suivante part avec son identifiant", async () => {
    const { asked } = stubHistory();
    const { panel, ask } = await openDali();

    await ask("C'est quoi la VaR ?");
    await within(panel).findByText("Lire le passage : VaR (Value at Risk)");
    await ask("et le put ?");

    await waitFor(() => {
      expect(asked).toHaveBeenCalledTimes(2);
    });
    const first = sentJson(asked.mock.calls[0]?.[0]) as { conversationId: string | null };
    const second = sentJson(asked.mock.calls[1]?.[0]) as { conversationId: string | null };
    expect(first.conversationId).toBeNull();
    expect(second.conversationId).toBe(CONVERSATION_ID);
  });

  it("liste les conversations, en reprend une telle qu'elle a été répondue", async () => {
    stubHistory();
    const { user, panel } = await openDali();

    await user.click(within(panel).getByRole("button", { name: "Mes conversations" }));
    const list = await within(panel).findByRole("list", { name: "Mes conversations avec Dali" });
    await user.click(within(list).getByRole("button", { name: /^C'est quoi la VaR \?/ }));

    expect(
      await within(panel).findByText("La perte qu'on ne dépasse qu'une fois sur vingt."),
    ).toBeVisible();
    expect(within(panel).getByText("C'est quoi la VaR ?")).toBeVisible();
  });

  it("renomme sur place, et ne supprime qu'après confirmation", async () => {
    const { renamed, deleted } = stubHistory();
    const { user, panel } = await openDali();
    await user.click(within(panel).getByRole("button", { name: "Mes conversations" }));
    const list = await within(panel).findByRole("list", { name: "Mes conversations avec Dali" });

    await user.click(
      within(list).getByRole("button", { name: "Renommer « C'est quoi la VaR ? »" }),
    );
    const field = within(list).getByLabelText("Nouveau titre");
    await user.clear(field);
    await user.type(field, "Ma VaR");
    await user.click(within(list).getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => {
      expect(renamed).toHaveBeenCalledOnce();
    });
    expect(sentJson(renamed.mock.calls[0]?.[0])).toEqual({ title: "Ma VaR" });

    await user.click(
      within(list).getByRole("button", { name: "Supprimer « C'est quoi la VaR ? »" }),
    );
    expect(deleted).not.toHaveBeenCalled();
    expect(within(list).getByText("Supprimer « C'est quoi la VaR ? » ?")).toBeVisible();
    await user.click(within(list).getByRole("button", { name: "Supprimer" }));
    await waitFor(() => {
      expect(deleted).toHaveBeenCalledOnce();
    });
  });

  it("sans conversation, le dit simplement", async () => {
    stubHistory([]);
    const { user, panel } = await openDali();

    await user.click(within(panel).getByRole("button", { name: "Mes conversations" }));

    expect(await within(panel).findByText(/^Aucune conversation pour l'instant/)).toBeVisible();
  });
});

describe("Dali mis en valeur (EXT-119)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const QUESTIONS = [
    "À quoi sert cette page ?",
    "C'est quoi la VaR ?",
    "Comment passer un ordre ?",
  ];

  function stubSuggestions() {
    const asked = vi.fn<FakeHandler>((init) =>
      streamResponse(reply(sentJson(init) as SentQuestion)),
    );
    const suggested = vi.fn<FakeHandler>((_init, url) =>
      jsonResponse(200, {
        questions: url.searchParams.get("page") === "/portfolios" ? QUESTIONS : [],
        writer: { provider: "Groq", isExternal: true },
      }),
    );
    stubPlatform({
      ...sessionHandlers(TRADER),
      "POST /api/v1/dali/questions/stream": asked,
      "GET /api/v1/dali/suggestions": suggested,
    });
    return { asked, suggested };
  }

  it("le panneau vide propose trois questions sur la page ouverte, posées d'un clic", async () => {
    const { asked } = stubSuggestions();
    const { user, panel } = await openDali("/portfolios");

    const proposed = await within(panel).findByRole("list", { name: "Questions proposées" });
    expect(
      within(proposed)
        .getAllByRole("button")
        .map((button) => button.textContent),
    ).toEqual(QUESTIONS);
    await user.click(within(proposed).getByRole("button", { name: "C'est quoi la VaR ?" }));

    await waitFor(() => {
      expect(asked).toHaveBeenCalledOnce();
    });
    expect((sentJson(asked.mock.calls[0]?.[0]) as SentQuestion).question).toBe(
      "C'est quoi la VaR ?",
    );
    expect(
      await within(panel).findByText("La perte qu'on ne dépasse qu'une fois sur vingt."),
    ).toBeVisible();
  });

  it("nomme chez qui part une question avant la première, et dit quoi ne pas y écrire (AUD-25)", async () => {
    const { asked } = stubSuggestions();
    const { panel } = await openDali("/portfolios");

    expect(
      await within(panel).findByText(
        /Votre question part chez Groq, fournisseur de modèle de langue externe\. N'y mettez aucune donnée personnelle\./,
      ),
    ).toBeVisible();
    expect(within(panel).getByRole("link", { name: "Ce qui est envoyé" })).toHaveAttribute(
      "href",
      "/sources#methode-dali",
    );
    expect(asked).not.toHaveBeenCalled();
  });

  it("dit qu'une question ne quitte pas la plateforme quand le moteur du site répond seul (AUD-25)", async () => {
    stubPlatform({
      ...sessionHandlers(TRADER),
      "GET /api/v1/dali/suggestions": () =>
        jsonResponse(200, { questions: QUESTIONS, writer: null }),
    });
    const { panel } = await openDali("/portfolios");

    expect(
      await within(panel).findByText(
        /sans modèle de langue : votre question ne quitte pas la plateforme/,
      ),
    ).toBeVisible();
  });

  it("dit qu'un modèle installé sur le serveur garde la question dans la plateforme (AUD-25)", async () => {
    stubPlatform({
      ...sessionHandlers(TRADER),
      "GET /api/v1/dali/suggestions": () =>
        jsonResponse(200, {
          questions: QUESTIONS,
          writer: { provider: "host.docker.internal", isExternal: false },
        }),
    });
    const { panel } = await openDali("/portfolios");

    expect(
      await within(panel).findByText(
        /modèle installé sur le serveur de Floorlight \(host\.docker\.internal\) : votre question ne sort pas de la plateforme/,
      ),
    ).toBeVisible();
  });

  it("ne change pas de phrase sous les yeux : une ligne d'attente tant qu'on ne sait pas (AUD-25)", async () => {
    let answer: ((response: Response) => void) | undefined;
    stubPlatform({
      ...sessionHandlers(TRADER),
      "GET /api/v1/dali/suggestions": () =>
        new Promise<Response>((resolve) => {
          answer = resolve;
        }),
    });
    const { panel } = await openDali("/portfolios");

    expect(await within(panel).findByText(/^En français, en anglais ou en derja/)).toBeVisible();
    expect(within(panel).queryByText(/fournisseur de modèle de langue/)).toBeNull();
    expect(within(panel).queryByRole("link", { name: "Ce qui est envoyé" })).toBeNull();

    answer?.(
      jsonResponse(200, { questions: QUESTIONS, writer: { provider: "Groq", isExternal: true } }),
    );
    expect(await within(panel).findByText(/Votre question part chez Groq/)).toBeVisible();
  });

  it("dit comment lire la page ouverte, sans rien demander au modèle (EXT-150)", async () => {
    const { asked } = stubSuggestions();
    const { user, panel } = await openDali("/portfolios");

    await user.click(within(panel).getByRole("button", { name: "Comment lire cette page ?" }));

    const reading = within(panel).getByRole("region", { name: "Comment lire cette page" });
    expect(reading).toHaveTextContent("Suivre vos portefeuilles");
    expect(reading).toHaveTextContent("Données");
    expect(asked).not.toHaveBeenCalled();
  });

  it("s'ouvre en plein écran, avec ce que Dali sait faire et ne fait jamais (EXT-151)", async () => {
    stubSuggestions();
    const { user, panel } = await openDali("/portfolios");

    await user.click(within(panel).getByRole("link", { name: "Ouvrir Dali en plein écran" }));

    expect(await screen.findByRole("heading", { level: 1, name: "Assistant Dali" })).toBeVisible();
    const aside = screen.getByRole("complementary", { name: "Ce que Dali sait faire" });
    expect(aside).toHaveTextContent("Ce qu'il ne fait jamais");
    expect(aside).toHaveTextContent("conseil d'achat");
    expect(screen.getByLabelText("Votre question à Dali")).toBeVisible();
    expect(
      screen.queryByRole("link", { name: "Ouvrir Dali en plein écran" }),
    ).not.toBeInTheDocument();
  });

  it("l'en-tête de la page ouvre Dali sur cette page", async () => {
    stubSuggestions();
    await renderAppAt("/portfolios");
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Interroger Dali sur cette page" }));

    const panel = await screen.findByRole("dialog", { name: "Dali, l'assistant du site" });
    expect(await within(panel).findByRole("list", { name: "Questions proposées" })).toBeVisible();
  });
});

describe("Dali sans suggestions (EXT-119)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("reste utilisable : ni squelette sans fin, ni question proposée", async () => {
    stubPlatform({
      ...sessionHandlers(TRADER),
      "GET /api/v1/dali/suggestions": () =>
        jsonResponse(503, { status: 503, detail: "Indisponible." }),
    });
    const { panel } = await openDali();

    expect(await within(panel).findByText(/^En français, en anglais ou en derja/)).toBeVisible();
    await waitFor(() => {
      expect(within(panel).queryByText("Sur cette page")).toBeNull();
    });
    // Sans réponse, on ne sait pas chez qui part une question : la phrase prudente (AUD-25)
    expect(
      within(panel).getByText(/peut partir chez un fournisseur de modèle de langue externe/),
    ).toBeVisible();
    expect(within(panel).getByLabelText("Votre question à Dali")).toBeEnabled();
  });
});

describe("Dali au fur et à mesure (EXT-117)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("dit ce qu'il lit avant la réponse, puis rend la réponse vérifiée", async () => {
    const encoder = new TextEncoder();
    let send: (text: string) => void = () => undefined;
    let close: () => void = () => undefined;
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        send = (text) => {
          controller.enqueue(encoder.encode(text));
        };
        close = () => {
          controller.close();
        };
      },
    });
    stubPlatform({
      ...sessionHandlers(TRADER),
      "POST /api/v1/dali/questions/stream": () =>
        new Response(body, { status: 200, headers: { "Content-Type": "text/event-stream" } }),
    });
    const { panel, ask } = await openDali();

    await ask("C'est quoi la VaR ?");
    send(`event:progress\ndata:${JSON.stringify({ stage: "SEARCHING", readings: [] })}\n\n`);
    expect(await within(panel).findByText("Je cherche dans les contenus du site…")).toBeVisible();
    send(
      `event:progress\ndata:${JSON.stringify({
        stage: "READING",
        readings: [{ title: "VaR (Value at Risk)", source: "Le glossaire" }],
      })}\n\n`,
    );
    const reading = await within(panel).findByRole("list", { name: "Ce que lit Dali" });
    expect(reading).toHaveTextContent("VaR (Value at Risk) (Le glossaire)");

    send(`event:answer\ndata:${JSON.stringify(VAR_REPLY)}\n\n`);
    close();
    expect(
      await within(panel).findByText("La perte qu'on ne dépasse qu'une fois sur vingt."),
    ).toBeVisible();
    expect(within(panel).queryByRole("list", { name: "Ce que lit Dali" })).toBeNull();
  });

  it("une question refusée en route le dit, sans réponse inventée", async () => {
    stubPlatform({
      ...sessionHandlers(TRADER),
      "POST /api/v1/dali/questions/stream": () =>
        new Response(
          `event:problem\ndata:${JSON.stringify({ code: "CONVERSATION_NOT_FOUND", detail: "Cette conversation n'existe pas ou plus." })}\n\n`,
          { status: 200, headers: { "Content-Type": "text/event-stream" } },
        ),
    });
    const { panel, ask } = await openDali();

    await ask("et ensuite ?");

    expect(await within(panel).findByRole("alert")).toHaveTextContent(
      "Cette conversation n'existe pas ou plus.",
    );
  });
});
