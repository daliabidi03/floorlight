import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import {
  fakeAccount,
  type FakeHandler,
  sentJson,
  sessionHandlers,
  stubPlatform,
  TRADER_PERMISSIONS,
} from "@/test/fake-api";
import { catalogueHandlers } from "@/test/fake-market";
import { emitRealtime } from "@/test/fake-realtime";
import { FAKE_TEMPLATES, fakeBacktest, fakeJob, KO_RANGE } from "@/test/fake-strategies";
import { jsonResponse, renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });
const JOB_ID = "j0000000-0000-0000-0000-000000000001";
const BACKTEST_ID = "b0000000-0000-0000-0000-000000000001";

function stubStrategies(handlers: Record<string, FakeHandler> = {}) {
  return stubPlatform({
    ...sessionHandlers(TRADER),
    ...catalogueHandlers(),
    "GET /api/v1/market/strategy-templates": () => jsonResponse(200, FAKE_TEMPLATES),
    "GET /api/v1/market/instruments/KO/history-range": () => jsonResponse(200, KO_RANGE),
    [`GET /api/v1/market/backtests/${BACKTEST_ID}`]: () => jsonResponse(200, fakeBacktest()),
    ...handlers,
  });
}

describe("Stratégies et backtesting (ANA-03, ANA-04, ANA-05)", () => {
  it("propose quatre stratégies, la référence en premier, sur les 5 dernières années", async () => {
    stubStrategies();
    await renderAppAt("/strategies");

    expect(
      await screen.findByRole("group", { name: /Stratégies comparées \(4 sur 6\)/ }),
    ).toBeInTheDocument();
    const chosen = screen.getByRole("list", { name: "Stratégies choisies" });
    const names = within(chosen)
      .getAllByRole("listitem")
      .map((item) => item.querySelector("p")?.textContent);
    expect(names).toEqual([
      "1. Achat-conservation",
      "2. Croisement de moyennes mobiles",
      "3. RSI : survente et surachat",
      "4. Momentum",
    ]);
    expect(await screen.findByLabelText("Début")).toHaveValue("2021-10-26");
    expect(screen.getByLabelText("Fin")).toHaveValue("2026-10-26");
    expect(screen.getByText("Aucun backtest affiché")).toBeInTheDocument();
  });

  it("lance le backtest, suit sa progression en direct, puis montre courbes et mesures", async () => {
    const user = userEvent.setup();
    let isFinished = false;
    const start = vi.fn<FakeHandler>(() => jsonResponse(202, fakeJob()));
    stubStrategies({
      "POST /api/v1/market/backtests": start,
      [`GET /api/v1/market/jobs/${JOB_ID}`]: () =>
        jsonResponse(
          200,
          isFinished
            ? fakeJob({
                status: "SUCCEEDED",
                progress: 100,
                message: "Terminé",
                resultId: BACKTEST_ID,
              })
            : fakeJob({ status: "RUNNING", progress: 10, message: "Lecture de l'historique" }),
        ),
    });
    await renderAppAt("/strategies");
    await screen.findByLabelText("Début");

    await user.click(screen.getByRole("button", { name: "Lancer le backtest" }));

    expect(sentJson(start.mock.calls.at(-1)?.[0])).toEqual({
      symbol: "KO",
      firstDay: "2021-10-26",
      lastDay: "2026-10-26",
      initialCapital: "10000",
      strategies: [
        { templateId: "buy-and-hold", parameters: {} },
        { templateId: "moving-average-crossover", parameters: { fast: 20, slow: 50 } },
        { templateId: "rsi-reversal", parameters: { period: 14, oversold: 30, overbought: 70 } },
        { templateId: "momentum", parameters: { period: 60 } },
      ],
    });
    const progress = await screen.findByRole("progressbar", { name: "Backtest" });
    await waitFor(() => {
      expect(progress).toHaveAttribute("aria-valuenow", "10");
    });

    act(() => {
      emitRealtime("/user/queue/jobs", {
        service: "market-engine",
        jobId: JOB_ID,
        kind: "backtest",
        status: "RUNNING",
        progress: 55,
        message: "Stratégie 3 sur 4 : RSI : survente et surachat",
        resultId: null,
      });
    });
    expect(progress).toHaveAttribute("aria-valuenow", "55");
    expect(screen.getByText("Stratégie 3 sur 4 : RSI : survente et surachat")).toBeInTheDocument();

    isFinished = true;
    act(() => {
      emitRealtime("/user/queue/jobs", {
        service: "market-engine",
        jobId: JOB_ID,
        kind: "backtest",
        status: "SUCCEEDED",
        progress: 100,
        message: "Terminé",
        resultId: BACKTEST_ID,
      });
    });

    expect(await screen.findByText("KO du 26/10/2021 au 26/10/2026")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Croisement de moyennes mobiles finit en tête : +23,4 %, contre +12,1 % pour l'achat-conservation, frais compris.",
      ),
    ).toBeInTheDocument();
    const metrics = screen.getByRole("table", { name: "Mesures de chaque stratégie" });
    // Une ligne par mesure, une colonne par stratégie ; la meilleure valeur de chaque ligne est dite
    expect(within(metrics).getAllByRole("row")).toHaveLength(10);
    expect(
      within(metrics)
        .getAllByRole("columnheader")
        .map((header) => header.textContent),
    ).toEqual([
      expect.stringContaining("Mesure"),
      expect.stringContaining("Achat-conservation"),
      expect.stringContaining("Croisement de moyennes mobiles"),
    ]);
    const finalValues = within(metrics).getByRole("row", { name: /Valeur finale/ });
    expect(finalValues).toHaveTextContent("12 340,00 USD (la meilleure)");
    expect(screen.getByText(/Yahoo Finance — usage personnel/)).toBeInTheDocument();
    const rules = screen.getByRole("region", { name: "Règles de chaque stratégie" });
    expect(rules).toHaveTextContent("Garder jusqu'à la fin de la période.");
    expect(rules).toHaveTextContent(
      "Acheter quand la moyenne mobile simple sur 20 séances est au-dessus de la moyenne mobile simple sur 50 séances.",
    );
  });

  it("explique un backtest refusé par le serveur", async () => {
    const user = userEvent.setup();
    stubStrategies({
      "POST /api/v1/market/backtests": () =>
        jsonResponse(422, {
          type: "about:blank",
          title: "Règle non respectée",
          status: 422,
          code: "PERIOD_OUTSIDE_HISTORY",
          detail: "L'historique de KO va du 03/01/2007 au 26/10/2026.",
        }),
    });
    await renderAppAt("/strategies");
    await screen.findByLabelText("Début");

    await user.click(screen.getByRole("button", { name: "Lancer le backtest" }));

    expect(await screen.findByText("Backtest refusé")).toBeInTheDocument();
    expect(
      screen.getByText("L'historique de KO va du 03/01/2007 au 26/10/2026."),
    ).toBeInTheDocument();
  });

  it("vérifie la saisie avant l'envoi : capital et période", async () => {
    const user = userEvent.setup();
    const start = vi.fn<FakeHandler>(() => jsonResponse(202, fakeJob()));
    stubStrategies({ "POST /api/v1/market/backtests": start });
    await renderAppAt("/strategies");
    const capital = await screen.findByLabelText("Capital de départ");

    await user.clear(capital);
    await user.type(capital, "50");
    await user.clear(screen.getByLabelText("Fin"));
    await user.type(screen.getByLabelText("Fin"), "2021-11-01");
    await user.click(screen.getByRole("button", { name: "Lancer le backtest" }));

    expect(await screen.findByText("De 100 à 100 000 000.")).toBeInTheDocument();
    expect(screen.getByText("La période doit couvrir au moins un mois.")).toBeInTheDocument();
    expect(start).not.toHaveBeenCalled();
  });

  it("dit pourquoi un calcul a échoué, et permet d'annuler un calcul en cours", async () => {
    const user = userEvent.setup();
    const cancel = vi.fn<FakeHandler>(() =>
      jsonResponse(
        200,
        fakeJob({ status: "RUNNING", progress: 40, message: "Annulation demandée" }),
      ),
    );
    stubStrategies({
      [`GET /api/v1/market/jobs/${JOB_ID}`]: () =>
        jsonResponse(
          200,
          fakeJob({ status: "RUNNING", progress: 40, message: "Stratégie 2 sur 4" }),
        ),
      [`POST /api/v1/market/jobs/${JOB_ID}/cancel`]: cancel,
    });
    await renderAppAt(`/strategies?job=${JOB_ID}`);

    await user.click(await screen.findByRole("button", { name: "Annuler le calcul" }));
    expect(cancel).toHaveBeenCalledOnce();

    act(() => {
      emitRealtime("/user/queue/jobs", {
        service: "market-engine",
        jobId: JOB_ID,
        kind: "backtest",
        status: "FAILED",
        progress: 40,
        message: "Échoué",
        resultId: null,
      });
    });
    expect(await screen.findByText("Le calcul n'a pas abouti")).toBeInTheDocument();
  });

  it("rouvre un backtest enregistré depuis son adresse", async () => {
    stubStrategies();
    await renderAppAt(`/strategies?backtest=${BACKTEST_ID}`);

    expect(await screen.findByText("KO du 26/10/2021 au 26/10/2026")).toBeInTheDocument();
    expect(
      screen.getByRole("group", { name: "Graphique : valeur de chaque stratégie" }),
    ).toBeInTheDocument();
  });

  it("le dit quand la bibliothèque est indisponible", async () => {
    stubStrategies({
      "GET /api/v1/market/strategy-templates": () => jsonResponse(503, { status: 503 }),
    });
    await renderAppAt("/strategies");

    expect(
      await screen.findByText("La bibliothèque de stratégies est indisponible pour le moment."),
    ).toBeInTheDocument();
  });
});
