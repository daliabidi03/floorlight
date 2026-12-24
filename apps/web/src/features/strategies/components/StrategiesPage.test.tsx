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
    "GET /api/v1/live-strategies": () => jsonResponse(200, []),
    "GET /api/v1/portfolios": () => jsonResponse(200, []),
    // Les derniers backtests de l'état vide (EXT-236)
    "GET /api/v1/market/backtests": () => jsonResponse(200, []),
    ...handlers,
  });
}

/** Les paramètres (période, capital) sont repliés à l'ouverture : un clic les montre. */
async function openParameters() {
  await userEvent.click(await screen.findByRole("button", { name: /^3 Paramètres du backtest/ }));
}

/** Les stratégies choisies sont repliées à l'ouverture (EXT-246) : un clic les montre. */
async function openStrategies() {
  await userEvent.click(await screen.findByRole("button", { name: /^2 Stratégies/ }));
}

/** Les fichiers que le navigateur aurait téléchargés, et leurs noms. */
function captureDownloads() {
  const files: Blob[] = [];
  const names: string[] = [];
  Object.defineProperty(URL, "createObjectURL", {
    configurable: true,
    value: (blob: Blob) => {
      files.push(blob);
      return "blob:export";
    },
  });
  Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: () => undefined });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    names.push(this.download);
  });
  return { files, names };
}

describe("Stratégies et backtesting (ANA-03, ANA-04, ANA-05)", () => {
  it("propose quatre stratégies, la référence en premier, sur les 5 dernières années", async () => {
    stubStrategies();
    await renderAppAt("/strategies");

    // Quatre sections repliables, dans l'ordre de l'image 1 (instrument d'abord, EXT-236-R2) ;
    // repliée, chacune résume ce qui est choisi (B3)
    expect(
      await screen.findByRole("button", { name: /^2 Stratégies, 4 sur 6 : Achat-conservation/ }),
    ).toHaveAttribute("aria-expanded", "false");
    await openStrategies();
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
    await openParameters();
    expect(await screen.findByLabelText("Début")).toHaveValue("26/10/2021");
    expect(screen.getByLabelText("Fin")).toHaveValue("26/10/2026");
    expect(screen.getByText("Votre résultat s'affichera ici")).toBeInTheDocument();
  });

  it("chaque stratégie de la bibliothèque est expliquée, et une copie identique n'est pas proposée (EXT-32)", async () => {
    stubStrategies();
    await renderAppAt("/strategies");
    const user = userEvent.setup();

    // Le catalogue s'ouvre dans un tiroir (EXT-232)
    await openStrategies();
    await user.click(await screen.findByRole("button", { name: "Bibliothèque" }));
    const library = await screen.findByRole("list", { name: "Bibliothèque de stratégies" });
    const cards = within(library).getAllByRole("listitem");
    for (const card of cards) {
      expect(card).toHaveTextContent("Quand elle marche");
      expect(card).toHaveTextContent("Quand elle échoue");
    }
    expect(within(library).getByRole("button", { name: "Momentum : déjà choisie" })).toBeDisabled();
    expect(
      within(library).getByRole("button", { name: "Ajouter Retour à la moyenne" }),
    ).toBeEnabled();
  });

  it("cherche l'instrument dans tout le catalogue, filtré par classe, place et devise (EXT-33)", async () => {
    stubStrategies();
    await renderAppAt("/strategies");
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: /^Instrument/ }));
    const filters = await screen.findByRole("group", { name: "Filtres du catalogue" });
    await user.selectOptions(within(filters).getByLabelText("Devise"), "EUR");

    const options = within(screen.getByRole("listbox")).getAllByRole("option");
    expect(options.length).toBeGreaterThan(0);
    for (const option of options) {
      expect(option).toHaveTextContent("EUR");
    }
    expect(screen.getByText(/retenus par les filtres/)).toBeVisible();
  });

  it("un préréglage remplit les stratégies, la période et les protections communes", async () => {
    const user = userEvent.setup();
    const start = vi.fn<FakeHandler>(() => jsonResponse(202, fakeJob()));
    stubStrategies({ "POST /api/v1/market/backtests": start });
    await renderAppAt("/strategies");
    await openParameters();
    // L'historique de l'instrument arrivé : la période se calcule sur lui
    await waitFor(async () => {
      expect(await screen.findByLabelText("Début")).toHaveValue("26/10/2021");
    });

    await user.click(screen.getByRole("button", { name: /^Jouer les retournements/ }));

    await openStrategies();
    const chosen = screen.getByRole("list", { name: "Stratégies choisies" });
    expect(within(chosen).getAllByRole("listitem")[0]).toHaveTextContent("Achat-conservation");
    expect(screen.getByLabelText("Début")).toHaveValue("26/10/2025");
    await user.click(screen.getByRole("button", { name: /^4 Gestion du risque/ }));
    expect(screen.getByLabelText("Stop-loss (%)")).toHaveValue("5");
    expect(screen.getByLabelText("Take-profit (%)")).toHaveValue("10");
    await user.click(screen.getByRole("button", { name: "Lancer le backtest" }));
    await waitFor(() => {
      expect(start).toHaveBeenCalledTimes(1);
    });
    expect(sentJson(start.mock.calls[0]?.[0])).toMatchObject({
      firstDay: "2025-10-26",
      stopLoss: "0.05",
      takeProfit: "0.1",
    });
  });

  it("replié, le résumé écrit le capital au format français (EXT-241, V-36)", async () => {
    const user = userEvent.setup();
    stubStrategies();
    await renderAppAt("/strategies");
    await openParameters();
    const capital = await screen.findByLabelText("Capital de départ");
    await user.clear(capital);
    await user.type(capital, "50000");
    const section = screen.getByRole("button", { name: /^3 Paramètres du backtest/ });

    await user.click(section);

    expect(section).toHaveTextContent(/50 000 de capital/);
  });

  it("une erreur dans une section repliée la rouvre, et rien n'est envoyé", async () => {
    const user = userEvent.setup();
    const start = vi.fn<FakeHandler>(() => jsonResponse(202, fakeJob()));
    stubStrategies({ "POST /api/v1/market/backtests": start });
    await renderAppAt("/strategies");
    await openParameters();
    const capital = await screen.findByLabelText("Capital de départ");
    await user.clear(capital);
    await user.type(capital, "50");
    const section = screen.getByRole("button", { name: /^3 Paramètres du backtest/ });
    await user.click(section);
    expect(section).toHaveAttribute("aria-expanded", "false");

    await user.click(screen.getByRole("button", { name: "Lancer le backtest" }));

    expect(await screen.findByText("De 100 à 100 000 000.")).toBeVisible();
    expect(section).toHaveAttribute("aria-expanded", "true");
    expect(start).not.toHaveBeenCalled();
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
    await openParameters();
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
        "Croisement de moyennes mobiles en tête : +23,4 %, contre +12,1 % en achat-conservation, frais compris.",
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
    // La source et sa licence : dans la barre d'état, la licence derrière ⓘ (EXT-232)
    await user.click(screen.getByRole("button", { name: "C'est quoi : Source et licence" }));
    expect(await screen.findByText(/Yahoo Finance — usage personnel/)).toBeInTheDocument();
    // Les règles : dans l'onglet « Explication » de l'analyse (EXT-236-R2, image 1)
    await user.click(screen.getByRole("tab", { name: "Explication" }));
    const rules = screen.getByRole("region", { name: "Règles de chaque stratégie" });
    expect(rules).toHaveTextContent("Garder jusqu'à la fin de la période.");
    expect(rules).toHaveTextContent(
      "Acheter quand la moyenne mobile simple sur 20 séances est au-dessus de la moyenne mobile simple sur 50 séances.",
    );
  });

  it("détaille une stratégie : chiffres clés, journal des ordres et barre d'état (EXT-232)", async () => {
    const backtest = fakeBacktest();
    const detailed = backtest.strategies.at(-1);
    if (detailed === undefined) {
      throw new Error("Le backtest de test a des stratégies.");
    }
    detailed.trades = [
      {
        day: "2026-10-23",
        side: "BUY",
        reason: "ENTRY",
        quantity: "100",
        price: "61.25",
        notional: "6125.00",
        commission: "6.13",
        spreadCost: "3.06",
        impactCost: "0.00",
      },
      {
        day: "2026-10-26",
        side: "SELL",
        reason: "STOP_LOSS",
        quantity: "100",
        price: "58.10",
        notional: "5810.00",
        commission: "5.81",
        spreadCost: "2.90",
        impactCost: "0.00",
      },
    ];
    stubStrategies({
      [`GET /api/v1/market/backtests/${BACKTEST_ID}`]: () => jsonResponse(200, backtest),
      [`GET /api/v1/market/jobs/${backtest.jobId}`]: () =>
        jsonResponse(
          200,
          fakeJob({
            status: "SUCCEEDED",
            startedAt: "2026-10-31T09:00:08.000Z",
            finishedAt: "2026-10-31T09:00:11.200Z",
          }),
        ),
    });
    await renderAppAt(`/strategies?backtest=${BACKTEST_ID}`);
    const user = userEvent.setup();

    // La dernière stratégie est détaillée d'abord : ses six chiffres en grand, calculés par le moteur
    const keyFigures = await screen.findByLabelText(
      "Chiffres clés : Croisement de moyennes mobiles",
    );
    expect(keyFigures).toHaveTextContent("+23,4 %");
    expect(keyFigures).toHaveTextContent("0,83");
    expect(keyFigures).toHaveTextContent("-9,9 %");
    // Le journal des ordres, dans l'onglet « Transactions » (EXT-236-R2) : le sens, le motif, le
    // montant, la quantité et le prix
    await user.click(screen.getByRole("tab", { name: "Transactions" }));
    const journal = screen.getByRole("table", {
      name: "Journal des ordres : Croisement de moyennes mobiles",
    });
    expect(within(journal).getAllByRole("row")).toHaveLength(3);
    expect(journal).toHaveTextContent("Achat");
    expect(journal).toHaveTextContent("signal d'entrée");
    expect(journal).toHaveTextContent("stop-loss");
    expect(journal).toHaveTextContent("6 125,00");
    expect(journal).toHaveTextContent("100 × 58,10");
    // La barre d'état : les vraies valeurs, dont la durée lue sur le job
    const status = screen.getByLabelText("État du backtest");
    await waitFor(() => {
      expect(status).toHaveTextContent("3,2 s");
    });
    expect(status).toHaveTextContent("Séances3");
    expect(status).toHaveTextContent("exécution 1.0.0 · paramètres v3");

    // Une autre stratégie détaillée : ses chiffres et son journal
    await user.selectOptions(screen.getByLabelText("Stratégie détaillée"), "Achat-conservation");
    expect(screen.getByLabelText("Chiffres clés : Achat-conservation")).toHaveTextContent(
      "+12,1 %",
    );
    expect(screen.getByText("Achat-conservation · 0 ordre · montants en USD")).toBeInTheDocument();
    expect(screen.getByText("Aucun ordre")).toBeInTheDocument();
  });

  it("montre le taux de réussite, les mois, le drawdown et les positions calculés par le moteur (EXT-236, EXT-237)", async () => {
    const base = fakeBacktest();
    const [hold, crossover] = base.strategies;
    if (hold === undefined || crossover === undefined) {
      throw new Error("deux stratégies attendues");
    }
    const backtest = {
      ...base,
      strategies: [
        hold,
        {
          ...crossover,
          performance: {
            positions: {
              closedPositions: 3,
              winningPositions: 2,
              losingPositions: 1,
              winRate: 2 / 3,
              averageGain: "68.00",
              averageLoss: "-53.00",
              bestPosition: "98.00",
              worstPosition: "-53.00",
              profitFactor: 136 / 53,
              hasOpenPosition: true,
            },
            monthlyReturns: [
              { month: "2026-09", lastDay: "2026-09-30", simpleReturn: 0.05 },
              { month: "2026-10", lastDay: "2026-10-26", simpleReturn: -0.02 },
            ],
            drawdown: [0, 0.031, 0],
          },
        },
      ],
    };
    stubStrategies({
      [`GET /api/v1/market/backtests/${BACKTEST_ID}`]: () => jsonResponse(200, backtest),
    });
    await renderAppAt(`/strategies?backtest=${BACKTEST_ID}`);
    const user = userEvent.setup();

    // La dernière stratégie, détaillée d'abord : son taux de réussite parmi les grands chiffres
    const keyFigures = await screen.findByLabelText(
      "Chiffres clés : Croisement de moyennes mobiles",
    );
    expect(keyFigures).toHaveTextContent("66,7 %");
    expect(keyFigures).toHaveTextContent("2 gagnantes sur 3 refermées");
    // Les positions, dans l'onglet « Transactions » (EXT-236-R2) : facteur de profit, moyennes,
    // extrêmes ; la position ouverte est signalée
    await user.click(screen.getByRole("tab", { name: "Transactions" }));
    const outcome = screen.getByLabelText(
      "Résultat des positions : Croisement de moyennes mobiles",
    );
    expect(outcome).toHaveTextContent("2,57");
    expect(outcome).toHaveTextContent("-53,00");
    expect(
      screen.getByText("Une position restée ouverte à la fin n'est pas comptée."),
    ).toBeVisible();
    // Les mois et le drawdown, en tableau, dans l'onglet « Risque » (EXT-236-R2)
    await user.click(screen.getByRole("tab", { name: "Risque" }));
    expect(
      screen.getByRole("table", { name: "Rendement mensuel : Croisement de moyennes mobiles" }),
    ).toHaveTextContent("septembre 2026");
    expect(
      screen.getByRole("table", { name: "Courbe de drawdown : Croisement de moyennes mobiles" }),
    ).toHaveTextContent("-3,1 %");

    // Achat-conservation, calculé avant ces mesures : « non calculé », jamais 0
    await user.selectOptions(screen.getByLabelText("Stratégie détaillée"), "Achat-conservation");
    expect(screen.getByLabelText("Chiffres clés : Achat-conservation")).toHaveTextContent(
      "Non calculé",
    );
    expect(screen.getAllByText("Non calculé pour ce backtest").length).toBeGreaterThanOrEqual(2);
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
    await openParameters();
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
    await openParameters();
    const capital = await screen.findByLabelText("Capital de départ");

    await user.clear(capital);
    await user.type(capital, "50");
    await user.clear(screen.getByLabelText("Fin"));
    await user.type(screen.getByLabelText("Fin"), "01112021");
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

  it("ne propose la marche en direct qu'à un compte qui gère des portefeuilles, sans lui demander ses portefeuilles", async () => {
    const analyst = fakeAccount({
      roles: ["ANALYST"],
      permissions: TRADER_PERMISSIONS.filter((permission) => permission !== "portfolio:manage"),
    });
    const portfolios = vi.fn(() => jsonResponse(403, { status: 403, detail: "Accès refusé." }));
    stubStrategies({ ...sessionHandlers(analyst), "GET /api/v1/portfolios": portfolios });
    await renderAppAt(`/strategies?backtest=${BACKTEST_ID}`);

    expect(await screen.findByText("KO du 26/10/2021 au 26/10/2026")).toBeInTheDocument();
    expect(screen.queryByText(/Branchez-la sur les cotations en direct/)).not.toBeInTheDocument();
    expect(portfolios).not.toHaveBeenCalled();
  });

  it("explique le résultat de la stratégie choisie, phrase par phrase (EXT-34)", async () => {
    stubStrategies();
    await renderAppAt(`/strategies?backtest=${BACKTEST_ID}`);
    const user = userEvent.setup();

    // L'explication, dans l'onglet « Explication » de l'analyse (EXT-236-R2, image 1)
    await user.click(await screen.findByRole("tab", { name: "Explication" }));
    expect(await screen.findByRole("heading", { name: "Pourquoi ce résultat" })).toBeVisible();
    await user.selectOptions(screen.getByLabelText("Stratégie expliquée"), "Achat-conservation");
    const report = screen.getByLabelText("Rapport expliqué : Achat-conservation");
    expect(report).toHaveTextContent("Face à l'achat-conservation");
    expect(report).toHaveTextContent("Sur le passé seulement");
  });

  it("rouvre un test face à l'incertitude : verdict, critères, chemins synthétiques étiquetés (EXT-35)", async () => {
    const histogram = [
      { low: -0.2, high: 0, share: 0.3 },
      { low: 0, high: 0.2, share: 0.7 },
    ];
    stubStrategies({
      "GET /api/v1/market/strategy-studies/uncertainty/u1": () =>
        jsonResponse(200, {
          id: "u1",
          createdAt: "2026-11-08T09:00:00Z",
          symbol: "KO",
          currency: "USD",
          strategyName: "Momentum",
          seed: 20261107,
          sources: [],
          pathsPerMethod: 100,
          actualReturn: 0.12,
          lossProbability: 0.3,
          worstShareAverage: -0.18,
          percentiles: [-0.1, 0.06, 0.2],
          returns: histogram,
          methods: [
            {
              code: "BOOTSTRAP",
              label: "Historiques rééchantillonnés par blocs",
              isSynthetic: false,
              lossProbability: 0.25,
              percentiles: [-0.08, 0.07, 0.2],
            },
            {
              code: "GBM",
              label: "Chemins GBM calibrés",
              isSynthetic: true,
              lossProbability: 0.3,
              percentiles: [-0.1, 0.06, 0.21],
            },
            {
              code: "MERTON",
              label: "Chemins de Merton à sauts calibrés",
              isSynthetic: true,
              lossProbability: 0.35,
              percentiles: [-0.15, 0.05, 0.2],
            },
          ],
          calibration: {
            gbm: { drift: 0.0004, volatility: 0.012 },
            merton: {
              drift: 0.0004,
              volatility: 0.01,
              jumpIntensity: 0.01,
              jumpMean: -0.04,
              jumpVolatility: 0.02,
            },
          },
          walkForward: [
            { firstDay: "2022-01-03", lastDay: "2022-12-30", totalReturn: 0.04 },
            { firstDay: "2023-01-03", lastDay: "2023-12-29", totalReturn: -0.02 },
          ],
          fees: [
            { multiplier: 0, totalReturn: 0.14 },
            { multiplier: 2, totalReturn: 0.09 },
          ],
          neighbours: [{ label: "Recul", value: 15, totalReturn: 0.05 }],
          verdict: {
            isRobust: false,
            sentence:
              "Fragile : sous-périodes ; le résultat du backtest dépend trop de l'histoire exacte du passé.",
            criteria: [
              {
                label: "Probabilité de perte",
                isMet: true,
                explanation: "30 % des histoires finissent en perte.",
              },
              {
                label: "Sous-périodes",
                isMet: false,
                explanation: "1 sous-période gagnante sur 2.",
              },
            ],
          },
          method: "La stratégie est rejouée.",
          disclaimer: "Simulation éducative — pas un conseil en investissement.",
        }),
    });
    await renderAppAt("/strategies?incertitude=u1");

    expect(await screen.findByText("Fragile")).toBeVisible();
    const criteria = screen.getByRole("list", { name: "Critères du verdict" });
    expect(within(criteria).getAllByRole("listitem")[1]).toHaveTextContent(
      "Sous-périodes (non rempli) : 1 sous-période gagnante sur 2.",
    );
    const methods = screen.getByRole("table", { name: "Résultats par méthode" });
    expect(within(methods).getByRole("row", { name: /Chemins GBM calibrés/ })).toHaveTextContent(
      "Synthétique",
    );
    // La probabilité de perte et la moyenne des 5 % pires, en chiffres
    expect(screen.getAllByText(/^30\s%$/).length).toBeGreaterThan(0);
    expect(screen.getByText(/^-18,0\s%$/)).toBeVisible();
  });

  it("exporte mesures et courbes en CSV, nombres à la virgule décimale (Excel en français)", async () => {
    const user = userEvent.setup();
    const { files } = captureDownloads();
    stubStrategies();
    await renderAppAt(`/strategies?backtest=${BACKTEST_ID}`);

    const metrics = await screen.findByRole("group", { name: "Mesures de chaque stratégie" });
    await user.click(
      within(metrics.parentElement ?? metrics).getByRole("button", { name: "Exporter en CSV" }),
    );
    await user.click(screen.getByText("Voir les données"));
    const curves = screen.getByRole("group", {
      name: "Valeur de chaque stratégie, séance par séance",
    });
    await user.click(
      within(curves.parentElement ?? curves).getByRole("button", { name: "Exporter en CSV" }),
    );

    const [measuresCsv, curvesCsv] = await Promise.all(files.map((file) => file.text()));
    expect(measuresCsv).toContain("Valeur finale;11210,00;12340,00");
    expect(measuresCsv).toContain("Rendement;0,121;0,234");
    expect(measuresCsv).toContain("Ratio de Sharpe;0,83;0,83");
    expect(curvesCsv).toContain("2026-10-26;11210,00;12340,00");
    vi.restoreAllMocks();
  });

  it("télécharge le rapport PDF du résultat, ou dit pourquoi c'est impossible (UI-09)", async () => {
    const user = userEvent.setup();
    const { files, names } = captureDownloads();
    let isGone = false;
    const report = vi.fn<FakeHandler>(() =>
      isGone
        ? jsonResponse(404, { status: 404, detail: "Backtest introuvable." })
        : new Response("%PDF-1.4", { status: 200, headers: { "Content-Type": "application/pdf" } }),
    );
    stubStrategies({ [`GET /api/v1/market/backtests/${BACKTEST_ID}/report.pdf`]: report });
    await renderAppAt(`/strategies?backtest=${BACKTEST_ID}`);

    const button = await screen.findByRole("button", {
      name: "Rapport PDF de KO du 26/10/2021 au 26/10/2026",
    });
    await user.click(button);

    await waitFor(() => {
      expect(names).toEqual(["backtest-KO-rapport.pdf"]);
    });
    expect(await files[0]?.text()).toBe("%PDF-1.4");
    expect(new Headers(report.mock.calls[0]?.[0]?.headers).get("Accept")).toBe("application/pdf");

    isGone = true;
    await user.click(button);
    expect(await screen.findByRole("alert")).toHaveTextContent("Backtest introuvable.");
    vi.restoreAllMocks();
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
