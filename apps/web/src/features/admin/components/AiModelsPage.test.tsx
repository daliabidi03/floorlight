import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useToastStore } from "@/shared/ui/toast-store";
import {
  fakeAccount,
  type FakeHandler,
  sentJson,
  sessionHandlers,
  stubPlatform,
} from "@/test/fake-api";
import { fakeAgentRun, fakeAgentRunSummary } from "@/test/fake-agent";
import { fakeAiJob, fakeAssetScoreModel, fakeTrendModel } from "@/test/fake-ai";
import { catalogueHandlers } from "@/test/fake-market";
import { jsonResponse, renderAppAt } from "@/test/render";

const ADMIN = fakeAccount();
const ACTIVE = fakeTrendModel({ id: "m1", version: 1, isActive: true });
const WAITING = fakeTrendModel({
  id: "m2",
  version: 2,
  isActive: false,
  hasSyntheticDays: true,
  trainedAt: "2026-11-03T11:00:00Z",
});

/** Le guide de la page, réduit, comme ai-service le donne (EXT-80). */
const MODELS_GUIDE = {
  questions: [
    {
      question: "Pourquoi cette page existe-t-elle ?",
      answer: "Une IA doit être choisie par une personne.",
    },
    { question: "Quand s'en sert-on ?", answer: "Pour un nouvel instrument, sans prédiction." },
  ],
  families: [
    {
      code: "TREND",
      title: "Prédiction de tendance",
      candidates: "ARIMA(1,0,0), XGBoost, XGBoost avec sentiment, LSTM.",
      validation: "Walk-forward sur 1 260 séances : 252 pour apprendre.",
      criterion: "La plus petite erreur absolue moyenne hors échantillon.",
      reference: "Référence naïve (tendance moyenne).",
      activation: "La première version d'un instrument devient active.",
    },
  ],
};

function stubModels(handlers: Record<string, FakeHandler> = {}) {
  return stubPlatform({
    ...sessionHandlers(ADMIN),
    ...catalogueHandlers(),
    "GET /api/v1/ai/trend-models": () => jsonResponse(200, [WAITING, ACTIVE]),
    "GET /api/v1/ai/asset-score-models": () => jsonResponse(200, []),
    "GET /api/v1/ai/agent-models/runs": () =>
      jsonResponse(200, [fakeAgentRunSummary(fakeAgentRun())]),
    "GET /api/v1/ai/sentiment/status": () =>
      jsonResponse(200, { latestRun: null, analysedArticles: 0, credit: "FinBERT" }),
    "GET /api/v1/risk-lab/model-comparisons/latest": () => jsonResponse(200, { comparison: null }),
    "GET /api/v1/ai/models-guide": () => jsonResponse(200, MODELS_GUIDE),
    ...handlers,
  });
}

describe("Modèles d'IA (ADM-07)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("dit pourquoi la page existe, quand s'en servir, et les critères de chaque famille (EXT-80)", async () => {
    stubModels();
    await renderAppAt("/admin/ai-models");
    const user = userEvent.setup();

    expect(await screen.findByText("Pourquoi cette page existe-t-elle ?")).toBeInTheDocument();
    expect(screen.getByText("Pour un nouvel instrument, sans prédiction.")).toBeInTheDocument();
    await user.click(screen.getByText("Les critères de choix, famille par famille"));
    const trend = screen.getByRole("listitem", { name: "Prédiction de tendance" });
    expect(trend).toHaveTextContent("Retenu selon");
    expect(trend).toHaveTextContent("Référence naïve (tendance moyenne).");
  });

  it("dit quand le guide de la page est indisponible, et le relit", async () => {
    const guide = vi
      .fn()
      .mockReturnValueOnce(jsonResponse(503, { status: 503, detail: "ai-service ne répond pas." }))
      .mockReturnValue(jsonResponse(200, MODELS_GUIDE));
    stubModels({ "GET /api/v1/ai/models-guide": guide });
    await renderAppAt("/admin/ai-models");
    const user = userEvent.setup();

    expect(await screen.findByText("ai-service ne répond pas.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Réessayer/ }));
    expect(await screen.findByText("Pourquoi cette page existe-t-elle ?")).toBeInTheDocument();
  });

  it("montre aussi les modèles du stress testing, et dit qu'ils ne s'activent pas", async () => {
    stubModels();
    await renderAppAt("/admin/ai-models?onglet=stress-testing");

    const section = await screen.findByRole("region", { name: "Modèles du stress testing" });
    expect(section).toHaveTextContent("la régression, vérifiable à la main, reste en service");
    expect(
      await within(section).findByRole("button", { name: /Comparer les modèles/ }),
    ).toBeEnabled();
  });

  it("montre les mesures du sentiment par langue, face à leur référence", async () => {
    stubModels({
      "GET /api/v1/ai/sentiment/status": () =>
        jsonResponse(200, {
          analysedArticles: 1900,
          credit: "FinBERT",
          latestRun: {
            id: "r1",
            articles: 12,
            seed: 1,
            mlflowRunId: "m1",
            finishedAt: "2026-11-05T08:00:00Z",
            scores: [
              {
                language: "fr",
                model: "TFIDF_LOGISTIC_FR",
                accuracy: 0.754,
                macroF1: 0.7,
                baselineAccuracy: 0.594,
                sentences: 4836,
                note: "Jeu traduit automatiquement de l'anglais ; validation croisée à 5 plis.",
              },
            ],
          },
        }),
    });
    await renderAppAt("/admin/ai-models?onglet=sentiment");

    const table = await screen.findByRole("table", { name: "Mesures du sentiment par langue" });
    expect(table).toHaveTextContent("Français");
    expect(table).toHaveTextContent("traduit automatiquement");
    expect(screen.getByRole("region", { name: "Sentiment des actualités" })).toHaveTextContent(
      /1\s900 titres analysés/,
    );
  });

  it("montre les derniers entraînements de l'agent, face à l'achat conservé", async () => {
    stubModels();
    await renderAppAt("/admin/ai-models?onglet=agent");

    const table = await screen.findByRole("table", { name: "Derniers entraînements de l'agent" });
    expect(table).toHaveTextContent("KO");
    expect(table).toHaveTextContent("+8,0");
    expect(table).toHaveTextContent("+12,0");
    expect(table).toHaveTextContent("40000");
  });

  it("dit qu'aucune version du score des actifs n'existe encore", async () => {
    stubModels();
    await renderAppAt("/admin/ai-models?onglet=scores");

    const card = await screen.findByRole("region", { name: "Score des actifs" });
    expect(await within(card).findByText("Aucune version entraînée")).toBeInTheDocument();
  });

  it("montre les versions du score, leur verdict, et active celle qui attend", async () => {
    const activated = fakeAssetScoreModel({ id: "a2", version: 2 });
    const activate = vi.fn<FakeHandler>(() => jsonResponse(200, activated));
    stubModels({
      "GET /api/v1/ai/asset-score-models": () =>
        jsonResponse(200, [
          fakeAssetScoreModel({ id: "a2", version: 2, isActive: false }),
          fakeAssetScoreModel(),
        ]),
      "POST /api/v1/ai/asset-score-models/a2/activate": activate,
    });
    await renderAppAt("/admin/ai-models?onglet=scores");
    const user = userEvent.setup();

    const table = await screen.findByRole("table", { name: "Versions du score des actifs" });
    expect(table).toHaveTextContent("3 instruments");
    // Calculé à la main sur le relevé : risque 6,2 % contre 7,1 % (meilleur), rendement 5,5 % contre
    // 5,4 % (pas meilleur)
    expect(table).toHaveTextContent("Risque 6,2 % d'erreur, contre 7,1 %");
    expect(table).toHaveTextContent("Rendement 5,5 % d'erreur, contre 5,4 %");
    expect(within(table).getAllByLabelText("meilleur que sa référence").length).toBeGreaterThan(0);
    expect(within(table).getAllByLabelText("pas meilleur que sa référence").length).toBeGreaterThan(
      0,
    );
    await user.click(within(table).getByRole("button", { name: /^Activer/ }));
    const dialog = await screen.findByRole("dialog", { name: "Activer la version 2 ?" });
    await user.click(within(dialog).getByRole("button", { name: "Activer" }));

    await waitFor(() => {
      expect(activate).toHaveBeenCalledOnce();
    });
  });

  it("met la version active en tête, même reçue après les autres (EXT-242)", async () => {
    stubModels({
      "GET /api/v1/ai/asset-score-models": () =>
        jsonResponse(200, [
          fakeAssetScoreModel({ id: "a3", version: 3, isActive: false }),
          fakeAssetScoreModel({ id: "a2", version: 2, isActive: false }),
          fakeAssetScoreModel(),
        ]),
    });
    await renderAppAt("/admin/ai-models?onglet=scores");

    const table = await screen.findByRole("table", { name: "Versions du score des actifs" });
    const firstRow = within(table).getAllByRole("row")[1];
    expect(firstRow).toHaveTextContent("Active");
  });

  it("lance un entraînement du score et en suit la progression", async () => {
    const start = vi.fn<FakeHandler>(() =>
      jsonResponse(202, fakeAiJob({ status: "QUEUED", progress: 0, message: "En attente" })),
    );
    stubModels({
      "POST /api/v1/ai/asset-score-models/trainings": start,
      "GET /api/v1/ai/jobs/j1": () => jsonResponse(200, fakeAiJob()),
    });
    await renderAppAt("/admin/ai-models?onglet=scores");
    const user = userEvent.setup();

    const card = await screen.findByRole("region", { name: "Score des actifs" });
    await user.click(within(card).getByRole("button", { name: "Nouvelle version" }));

    await waitFor(() => {
      expect(start).toHaveBeenCalledOnce();
    });
    expect(
      await within(card).findByText("Validation walk-forward : XGBoost, bloc 25 sur 60"),
    ).toBeInTheDocument();
  });

  it("liste les versions par instrument : laquelle prédit, le modèle retenu, face à la référence", async () => {
    stubModels();
    await renderAppAt("/admin/ai-models?onglet=versions&instrument=KO");

    const versions = await screen.findByRole("table", { name: "Versions des modèles de KO" });
    const waiting = within(versions).getByRole("row", { name: /v2/ });
    expect(waiting).toHaveTextContent("En attente");
    expect(waiting).toHaveTextContent("Synthétique");
    expect(waiting).toHaveTextContent("Fait mieux");
    const active = within(versions).getByRole("row", { name: /v1/ });
    expect(active).toHaveTextContent("Active");
    expect(within(active).queryByRole("button", { name: /Activer/ })).toBeNull();
  });

  it("montre le détail d'une version : comparaison des modèles, importance, reproductibilité", async () => {
    const user = userEvent.setup();
    stubModels();
    await renderAppAt("/admin/ai-models?onglet=versions&instrument=KO");

    const versions = await screen.findByRole("table", { name: "Versions des modèles de KO" });
    await user.click(within(versions).getByRole("button", { name: "Détails de la version 1" }));

    const dialog = await screen.findByRole("dialog", { name: "KO · version 1" });
    const comparison = within(dialog).getByRole("table", { name: /Mesures hors échantillon/ });
    expect(within(comparison).getByRole("row", { name: /XGBoost/ })).toHaveTextContent("Retenu");
    expect(within(comparison).getByRole("row", { name: /LSTM/ })).toHaveTextContent(
      "Ne fait pas mieux",
    );
    expect(dialog).toHaveTextContent("Graine 20261103");
    expect(dialog).toHaveTextContent("0a1b2c3d4e5f");
    expect(dialog).toHaveTextContent("Yahoo Finance");
  });

  it("active une version en attente après confirmation", async () => {
    const user = userEvent.setup();
    const fetchSpy = stubModels({
      "POST /api/v1/ai/trend-models/m2/activate": () =>
        jsonResponse(200, { ...WAITING, isActive: true }),
    });
    await renderAppAt("/admin/ai-models?onglet=versions&instrument=KO");

    const versions = await screen.findByRole("table", { name: "Versions des modèles de KO" });
    await user.click(within(versions).getByRole("button", { name: "Activer la version 2" }));
    const dialog = await screen.findByRole("dialog", {
      name: "Activer la version 2 de KO ?",
    });
    await user.click(within(dialog).getByRole("button", { name: "Activer" }));

    await waitFor(() => {
      expect(useToastStore.getState().toasts.at(-1)?.title).toBe("Version activée");
    });
    expect(fetchSpy.mock.calls.some(([input]) => input.endsWith("/trend-models/m2/activate"))).toBe(
      true,
    );
  });

  it("lance l'entraînement d'un instrument et suit sa progression", async () => {
    const user = userEvent.setup();
    const fetchSpy = stubModels({
      "POST /api/v1/ai/trend-models/trainings": () =>
        jsonResponse(202, fakeAiJob({ status: "QUEUED", progress: 0, message: "En attente" })),
      "GET /api/v1/ai/jobs/j1": () => jsonResponse(200, fakeAiJob()),
    });
    await renderAppAt("/admin/ai-models");

    await user.click(await screen.findByRole("button", { name: /Instrument/ }));
    await user.type(
      await screen.findByRole("combobox", { name: "Choisir l'instrument à modéliser" }),
      "KO",
    );
    await user.click(await screen.findByRole("option", { name: /KO/ }));
    await user.click(screen.getByRole("button", { name: "Lancer l'entraînement" }));

    expect(
      await screen.findByText("Validation walk-forward : XGBoost, bloc 25 sur 60"),
    ).toBeInTheDocument();
    const call = fetchSpy.mock.calls.find(([input]) => input.endsWith("/trend-models/trainings"));
    expect(sentJson(call?.[1])).toEqual({ symbol: "KO" });
  });

  it("dit le refus d'un entraînement (instrument inconnu)", async () => {
    const user = userEvent.setup();
    stubModels({
      "POST /api/v1/ai/trend-models/trainings": () =>
        jsonResponse(404, {
          status: 404,
          code: "INSTRUMENT_NOT_FOUND",
          detail: "L'instrument KO n'existe pas ou n'est plus actif.",
        }),
    });
    await renderAppAt("/admin/ai-models");

    await user.click(await screen.findByRole("button", { name: /Instrument/ }));
    await user.type(
      await screen.findByRole("combobox", { name: "Choisir l'instrument à modéliser" }),
      "KO",
    );
    await user.click(await screen.findByRole("option", { name: /KO/ }));
    await user.click(screen.getByRole("button", { name: "Lancer l'entraînement" }));

    expect(
      await screen.findByText("L'instrument KO n'existe pas ou n'est plus actif."),
    ).toBeInTheDocument();
  });

  it("sans version, invite à lancer le premier entraînement", async () => {
    stubModels({ "GET /api/v1/ai/trend-models": () => jsonResponse(200, []) });
    await renderAppAt("/admin/ai-models?onglet=versions");

    expect(await screen.findByText("Aucun modèle entraîné")).toBeInTheDocument();
  });

  it("montre l'erreur si les modèles sont indisponibles", async () => {
    stubModels({
      "GET /api/v1/ai/trend-models": () =>
        jsonResponse(503, { status: 503, detail: "Service indisponible" }),
    });
    await renderAppAt("/admin/ai-models?onglet=versions");

    expect(
      await screen.findByText("Les modèles sont indisponibles pour le moment."),
    ).toBeInTheDocument();
  });

  it("ne lit pas le catalogue des versions au premier affichage (EXT-243, A.2 n° 9)", async () => {
    const fetchSpy = stubModels();
    await renderAppAt("/admin/ai-models");
    const user = userEvent.setup();

    expect(
      await screen.findByRole("button", { name: "Lancer l'entraînement" }),
    ).toBeInTheDocument();
    expect(fetchSpy.mock.calls.some(([input]) => input.endsWith("/ai/trend-models"))).toBe(false);
    await user.click(screen.getByRole("tab", { name: "Versions entraînées" }));

    expect(await screen.findByRole("table", { name: "Versions entraînées" })).toBeInTheDocument();
    expect(fetchSpy.mock.calls.some(([input]) => input.endsWith("/ai/trend-models"))).toBe(true);
  });

  it("pagine les versions par dix, les actives en tête, et filtre un instrument", async () => {
    // Douze versions de KO, la v3 active ; deux d'AAPL, la v1 active
    const ko = Array.from({ length: 12 }, (_, index) =>
      fakeTrendModel({
        id: `ko${String(index + 1)}`,
        version: index + 1,
        isActive: index === 2,
        trainedAt: `2026-11-${String(index + 10)}T08:00:00Z`,
      }),
    );
    const aapl = [1, 2].map((version) =>
      fakeTrendModel({
        id: `aapl${String(version)}`,
        symbol: "AAPL",
        version,
        isActive: version === 1,
        trainedAt: `2026-10-0${String(version)}T08:00:00Z`,
      }),
    );
    stubModels({ "GET /api/v1/ai/trend-models": () => jsonResponse(200, [...ko, ...aapl]) });
    await renderAppAt("/admin/ai-models?onglet=versions");
    const user = userEvent.setup();

    const table = await screen.findByRole("table", { name: "Versions entraînées" });
    const rows = within(table).getAllByRole("row").slice(1);
    expect(rows).toHaveLength(10);
    // Les deux actives d'abord (la plus récente en tête), puis KO v12, v11…
    expect(rows[0]).toHaveTextContent(/KO.*v3/);
    expect(rows[1]).toHaveTextContent(/AAPL.*v1/);
    expect(rows[2]).toHaveTextContent(/KO.*v12/);
    expect(screen.getByText(/Page 1 sur 2/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Suivante/ }));
    expect(within(table).getAllByRole("row").slice(1)).toHaveLength(4);

    await user.selectOptions(screen.getByRole("combobox", { name: "Instrument" }), "AAPL");
    const filtered = await screen.findByRole("table", { name: "Versions des modèles de AAPL" });
    expect(within(filtered).getAllByRole("row").slice(1)).toHaveLength(2);
    expect(screen.queryByRole("navigation", { name: "Pagination" })).toBeNull();
  });
});
