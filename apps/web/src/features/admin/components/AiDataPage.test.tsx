import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import type { AiDatasetResponse } from "@/shared/lib/api/generated/ai-service";
import {
  fakeAccount,
  type FakeHandler,
  sentJson,
  sessionHandlers,
  stubPlatform,
} from "@/test/fake-api";
import { jsonResponse, renderAppAt } from "@/test/render";

const ADMIN = fakeAccount({ roles: ["ADMIN"], permissions: ["ai_data:manage", "ai_model:manage"] });

function dataset(overrides: Partial<AiDatasetResponse>): AiDatasetResponse {
  return {
    code: "market-history",
    name: "Historique quotidien des marchés",
    kind: "Cours",
    purpose: "Clôtures et volumes de chaque séance.",
    transformation: "Séances jamais modifiées.",
    usedBy: ["Prédiction de tendance", "Agent de trading"],
    rows: 2500,
    rowsUnit: "séances",
    firstDay: "2021-01-04",
    lastDay: "2026-10-30",
    updatedAt: "2026-11-06T06:00:00Z",
    fingerprint: null,
    sources: [
      {
        name: "Yahoo Finance",
        url: "https://finance.yahoo.com",
        licence: "Cours différés, usage pédagogique",
        retrievedAt: "2026-11-06T06:00:00Z",
        rows: 2500,
      },
    ],
    notes: [],
    state: "READY",
    canBeExcluded: false,
    exclusionReason: null,
    decidedAt: null,
    ...overrides,
  };
}

const NEWS = dataset({
  code: "news-sentiment",
  name: "Sentiment des actualités",
  kind: "Actualités",
  rows: 1900,
  rowsUnit: "titres",
  canBeExcluded: true,
});
const PHRASES = dataset({
  code: "phrasebank-fr",
  name: "Financial PhraseBank en français",
  rows: 4836,
  rowsUnit: "phrases",
  firstDay: null,
  lastDay: null,
  fingerprint: "0e1a06c4900fdae46091d031068601e3773ba067c7cecb5b0da1dcba5ce989a6",
  notes: ["Relecture humaine à faire : 0 phrases relues sur 60."],
  state: "TO_CHECK",
});

function stubData(handlers: Record<string, FakeHandler> = {}) {
  return stubPlatform({
    ...sessionHandlers(ADMIN),
    "GET /api/v1/ai/datasets": () => jsonResponse(200, [dataset({}), NEWS, PHRASES]),
    ...handlers,
  });
}

describe("Données IA (ADM-04)", () => {
  it("dit d'où vient chaque jeu, sous quelle licence, et ce qu'il nourrit", async () => {
    stubData();
    await renderAppAt("/admin/ai-data");

    const history = await screen.findByRole("region", {
      name: "Historique quotidien des marchés",
    });
    expect(history).toHaveTextContent(/2\s500 séances, du 04\/01\/2021 au 30\/10\/2026/);
    await userEvent.click(within(history).getByText("Préparation et sources", { exact: true }));
    expect(history).toHaveTextContent("Cours différés, usage pédagogique");
    expect(history).toHaveTextContent("Prédiction de tendance, Agent de trading");
    expect(within(history).queryByRole("button", { name: /^Écarter/ })).not.toBeInTheDocument();
  });

  it("montre l'empreinte et ce qu'il reste à vérifier", async () => {
    stubData();
    await renderAppAt("/admin/ai-data");

    const phrases = await screen.findByRole("region", {
      name: "Financial PhraseBank en français",
    });
    await userEvent.click(within(phrases).getByText("Préparation et sources", { exact: true }));
    expect(within(phrases).getByText("0e1a06c4900f")).toHaveAttribute(
      "title",
      expect.stringMatching(/^0e1a06c4/),
    );
    expect(phrases).toHaveTextContent("Relecture humaine à faire : 0 phrases relues sur 60.");
    expect(screen.getByText("1 jeu à vérifier sur 3.")).toBeInTheDocument();
  });

  it("n'écarte un jeu qu'avec une raison, et l'envoie au serveur", async () => {
    const user = userEvent.setup();
    const fetchSpy = stubData({
      "PUT /api/v1/ai/datasets/news-sentiment/usage": () =>
        jsonResponse(200, { ...NEWS, state: "EXCLUDED", exclusionReason: "Titres à vérifier" }),
    });
    await renderAppAt("/admin/ai-data");

    await user.click(
      await screen.findByRole("button", { name: "Écarter Sentiment des actualités" }),
    );
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByLabelText("Raison de cette décision"), "non");
    await user.click(within(dialog).getByRole("button", { name: "Écarter" }));

    expect(await within(dialog).findByText(/10 caractères au moins/)).toBeInTheDocument();

    await user.type(
      within(dialog).getByLabelText("Raison de cette décision"),
      " : titres à revoir",
    );
    await user.click(within(dialog).getByRole("button", { name: "Écarter" }));

    await waitFor(() => {
      const call = fetchSpy.mock.calls.find(([url]) => url.includes("/usage"));
      expect(sentJson(call?.[1])).toEqual({ isUsed: false, reason: "non : titres à revoir" });
    });
  });

  it("montre la raison d'un jeu écarté et permet de le reprendre", async () => {
    stubData({
      "GET /api/v1/ai/datasets": () =>
        jsonResponse(200, [
          {
            ...NEWS,
            state: "EXCLUDED",
            exclusionReason: "Titres à vérifier",
            decidedAt: "2026-11-06T09:00:00Z",
          },
        ]),
    });
    await renderAppAt("/admin/ai-data");

    expect(await screen.findByText("Écarté des prochains entraînements")).toBeInTheDocument();
    expect(screen.getByText(/Titres à vérifier/)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Reprendre Sentiment des actualités" }),
    ).toBeInTheDocument();
  });

  it("propose de réessayer quand le service ne répond pas", async () => {
    stubData({
      "GET /api/v1/ai/datasets": () =>
        jsonResponse(503, { title: "Service indisponible", detail: "ai-service ne répond pas." }),
    });
    await renderAppAt("/admin/ai-data");

    expect(await screen.findByText("ai-service ne répond pas.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Réessayer/ })).toBeInTheDocument();
  });
});
