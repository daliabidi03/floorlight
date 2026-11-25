import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  fakeAccount,
  type FakeHandler,
  sentJson,
  sessionHandlers,
  stubPlatform,
  TRADER_PERMISSIONS,
} from "@/test/fake-api";
import {
  fakeAiGuide,
  fakePredictionAnalysis,
  fakeTrendModel,
  fakeTrendPrediction,
} from "@/test/fake-ai";
import { marketHandlers } from "@/test/fake-market";
import { jsonResponse, renderAppAt } from "@/test/render";
import { useToastStore } from "@/shared/ui/toast-store";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });
// L'instrument des fiches simulées : la paire EUR/USD
const SYMBOL = "EURUSD";
const PREDICTION_ROUTE = `GET /api/v1/ai/predictions/${SYMBOL}`;
const MODEL = fakeTrendModel({ symbol: SYMBOL });
const PREDICTION = fakeTrendPrediction({ symbol: SYMBOL, model: MODEL });

function stubInstrument(handlers: Record<string, FakeHandler>, account = TRADER) {
  return stubPlatform({ ...sessionHandlers(account), ...marketHandlers(), ...handlers });
}

async function predictionCard() {
  return screen.findByRole("region", { name: "Tendance prévue par l'IA" });
}

describe("Tendance prévue sur la fiche actif (IA-PRD-01, XAI-INT)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("affiche la prévision, son intervalle, la référence, le modèle, l'explication et l'avertissement", async () => {
    stubInstrument({
      [PREDICTION_ROUTE]: () => jsonResponse(200, { symbol: SYMBOL, prediction: PREDICTION }),
    });
    await renderAppAt(`/markets/${SYMBOL}?onglet=prediction`);

    const card = await predictionCard();
    expect(await within(card).findByText("Hausse prévue")).toBeInTheDocument();
    expect(card).toHaveTextContent(/de\s.2,10\s%\sà\s\+3,50\s%/);
    expect(card).toHaveTextContent("71,70 USD");
    expect(card).toHaveTextContent("XGBoost fait mieux que la référence naïve");
    expect(card).toHaveTextContent("tire la prévision vers le haut");
    expect(card).toHaveTextContent("XGBoost, version 1 pour EURUSD");
    expect(card).toHaveTextContent("Yahoo Finance");
    expect(within(card).getByRole("note")).toHaveTextContent(
      "Simulation éducative — pas un conseil en investissement.",
    );
    expect(
      within(card).getByRole("row", { name: /Le RSI sur 14 séances 61,4/ }),
    ).toBeInTheDocument();
  });

  it("nomme l'intervalle par sa couverture mesurée, pas par sa cible (AUD-18)", async () => {
    const undercovering = fakeTrendModel({
      symbol: SYMBOL,
      scores: MODEL.scores.map((scores) =>
        scores.algorithm === MODEL.chosenAlgorithm
          ? { ...scores, intervalCoverage: 0.686 }
          : scores,
      ),
    });
    stubInstrument({
      [PREDICTION_ROUTE]: () =>
        jsonResponse(200, {
          symbol: SYMBOL,
          prediction: fakeTrendPrediction({ symbol: SYMBOL, model: undercovering }),
        }),
    });
    await renderAppAt(`/markets/${SYMBOL}?onglet=prediction`);

    const card = await predictionCard();
    expect(
      await within(card).findByText(/Intervalle : juste 69 fois sur 100 \(objectif 80\)/),
    ).toBeVisible();
    expect(card).not.toHaveTextContent(/devrait tomber/);
    expect(card).toHaveTextContent(
      /est tombée dans son intervalle 69\s%\sdes fois, pour 80\s%\svisés/,
    );
  });

  it("dit quelle IA prévoit, son calcul et ses modèles, à l'ouverture (EXT-73)", async () => {
    const user = userEvent.setup();
    stubInstrument({
      [PREDICTION_ROUTE]: () => jsonResponse(200, { symbol: SYMBOL, prediction: PREDICTION }),
      "GET /api/v1/ai/guide": () => jsonResponse(200, fakeAiGuide()),
    });
    await renderAppAt(`/markets/${SYMBOL}?onglet=prediction`);

    const card = await predictionCard();
    await user.click(await within(card).findByText("Comment cette IA prévoit"));

    expect(await within(card).findByText("Quelle IA ?")).toBeVisible();
    const chain = within(card).getByRole("list", {
      name: "Le calcul d'une prévision, étape par étape",
    });
    expect(chain).toHaveTextContent("Étape 3 sur 4La validation walk-forward");
    const models = within(card).getByRole("list", { name: "Les modèles de la tendance" });
    expect(models).toHaveTextContent("Réseau de neurones");
    expect(within(models).getByRole("button", { name: "C'est quoi : LSTM ?" })).toBeVisible();
  });

  it("dit qu'un modèle ne bat pas la référence et marque des données synthétiques", async () => {
    const model = fakeTrendModel({
      symbol: SYMBOL,
      hasSyntheticDays: true,
      scores: MODEL.scores.map((scores) =>
        scores.algorithm === "XGBOOST"
          ? { ...scores, meanAbsoluteError: 0.025, beatsBaseline: false }
          : scores,
      ),
    });
    stubInstrument({
      [PREDICTION_ROUTE]: () =>
        jsonResponse(200, {
          symbol: SYMBOL,
          prediction: { ...PREDICTION, model, hasSyntheticDays: true },
        }),
    });
    await renderAppAt(`/markets/${SYMBOL}?onglet=prediction`);

    const card = await predictionCard();
    expect(
      await within(card).findByText(/ne fait pas mieux que la référence naïve/),
    ).toBeInTheDocument();
    expect(within(card).getAllByText("Synthétique").length).toBeGreaterThan(0);
  });

  it("garde la prédiction dans « Mes analyses »", async () => {
    const user = userEvent.setup();
    const fetchSpy = stubInstrument({
      [PREDICTION_ROUTE]: () => jsonResponse(200, { symbol: SYMBOL, prediction: PREDICTION }),
      "POST /api/v1/ai/prediction-analyses": () => jsonResponse(201, fakePredictionAnalysis()),
    });
    await renderAppAt(`/markets/${SYMBOL}?onglet=prediction`);
    const card = await predictionCard();

    await user.click(await within(card).findByRole("button", { name: "Garder dans Mes analyses" }));

    await waitFor(() => {
      expect(useToastStore.getState().toasts.at(-1)?.title).toBe("Prédiction gardée");
    });
    const call = fetchSpy.mock.calls.find(([input]) =>
      input.endsWith("/api/v1/ai/prediction-analyses"),
    );
    expect(sentJson(call?.[1])).toEqual({ symbol: SYMBOL });
  });

  it("sans modèle entraîné, le dit au lieu d'inventer une prévision", async () => {
    stubInstrument({
      [PREDICTION_ROUTE]: () => jsonResponse(200, { symbol: SYMBOL, prediction: null }),
    });
    await renderAppAt(`/markets/${SYMBOL}?onglet=prediction`);

    const card = await predictionCard();
    expect(
      await within(card).findByText("Pas encore de modèle pour cet instrument"),
    ).toBeInTheDocument();
    expect(within(card).queryByRole("link", { name: "Entraîner un modèle" })).toBeNull();
    expect(within(card).queryByRole("button", { name: "Garder dans Mes analyses" })).toBeNull();
  });

  it("montre l'erreur du service et permet de réessayer", async () => {
    stubInstrument({
      [PREDICTION_ROUTE]: () =>
        jsonResponse(503, {
          status: 503,
          code: "HISTORY_UNAVAILABLE",
          detail: "L'historique des prix est indisponible : réessayez plus tard.",
        }),
    });
    await renderAppAt(`/markets/${SYMBOL}?onglet=prediction`);

    const card = await predictionCard();
    expect(
      await within(card).findByText(
        "L'historique des prix est indisponible : réessayez plus tard.",
      ),
    ).toBeInTheDocument();
    expect(within(card).getByRole("button", { name: "Réessayer" })).toBeInTheDocument();
  });

  it("n'apparaît pas sans la permission d'utiliser l'IA", async () => {
    const viewer = fakeAccount({ roles: ["INSTRUCTOR"], permissions: ["market:read"] });
    stubInstrument({}, viewer);
    await renderAppAt(`/markets/${SYMBOL}?onglet=prediction`);

    // Le titre de l'instrument, pas celui du chargement : celui-là est remplacé en cours de route
    // (cause d'un échec intermittent, 1 fois sur 3)
    expect(
      await screen.findByRole("heading", { level: 1, name: /Euro \/ Dollar américain/ }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Tendance prévue par l'IA" })).toBeNull();
  });
});
