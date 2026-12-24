import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import {
  fakeAccount,
  type FakeHandler,
  INSTRUCTOR_PERMISSIONS,
  sessionHandlers,
  stubPlatform,
  TRADER_PERMISSIONS,
} from "@/test/fake-api";
import { FAKE_PAIRS_SUMMARY } from "@/test/fake-advanced-strategies";
import { fakeAgentRun, fakeAgentRunSummary } from "@/test/fake-agent";
import { fakeAssetScore, fakeMarketSignals, fakePredictionAnalysis } from "@/test/fake-ai";
import { fakeBacktest, fakeBacktestSummary } from "@/test/fake-strategies";
import { captureDownloads } from "@/test/downloads";
import { createAppQueryClient } from "@/shared/lib/query-client";
import { jsonResponse, renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });
const FIRST = fakeBacktest({ id: "b1", name: "KO du 26/10/2021 au 26/10/2026" });
// Un second backtest, de capital différent : les montants ne se comparent plus
const SECOND = fakeBacktest({
  id: "b2",
  name: "KO à 5 000 USD",
  initialCapital: "5000",
  createdAt: "2026-10-31T10:00:00Z",
  strategies: FIRST.strategies.slice(0, 1).map((hold) => ({
    ...hold,
    equity: hold.equity.map((point) => ({
      ...point,
      value: String(Number(point.value) / 2),
    })),
    metrics: { ...hold.metrics, finalValue: "5605.00" },
  })),
});

function stubAnalyses(handlers: Record<string, FakeHandler> = {}, account = TRADER) {
  return stubPlatform({
    ...sessionHandlers(account),
    "GET /api/v1/ai/agent-runs": () => jsonResponse(200, []),
    "GET /api/v1/ai/portfolio-recommendations/mine": () => jsonResponse(200, []),
    "GET /api/v1/market/backtests": () =>
      jsonResponse(200, [fakeBacktestSummary(SECOND), fakeBacktestSummary(FIRST)]),
    "GET /api/v1/market/backtests/b1": () => jsonResponse(200, FIRST),
    "GET /api/v1/market/backtests/b2": () => jsonResponse(200, SECOND),
    "GET /api/v1/market/pairs-backtests": () => jsonResponse(200, []),
    "GET /api/v1/market/strategy-studies": () => jsonResponse(200, []),
    "GET /api/v1/weekly-reports": () => jsonResponse(200, []),
    "GET /api/v1/ai/prediction-analyses": () => jsonResponse(200, []),
    "GET /api/v1/ai/asset-analyses": () => jsonResponse(200, []),
    "GET /api/v1/market/jobs": () => jsonResponse(200, []),
    "GET /api/v1/ai/jobs": () => jsonResponse(200, []),
    ...handlers,
  });
}

const FAILED_BACKTEST_JOB = {
  jobId: "j-failed",
  kind: "backtest",
  status: "FAILED",
  progress: 10,
  message: "Lecture des cours",
  resultId: null,
  error: "Trop peu de séances sur la période choisie.",
  createdAt: "2026-11-02T08:00:00Z",
  startedAt: "2026-11-02T08:00:01Z",
  finishedAt: "2026-11-02T08:00:03Z",
};

describe("Mes analyses : toutes sur une liste (EXT-30)", () => {
  it("réunit résultats et calculs, avec un statut lisible et le résultat à rouvrir", async () => {
    stubAnalyses({
      "GET /api/v1/market/jobs": () => jsonResponse(200, [FAILED_BACKTEST_JOB]),
      "GET /api/v1/ai/prediction-analyses": () =>
        jsonResponse(200, [fakePredictionAnalysis({ id: "p1", symbol: "AAPL" })]),
    });
    await renderAppAt("/my-analyses");

    const table = await screen.findByRole("table", { name: "Toutes mes analyses" });
    await waitFor(() => {
      expect(within(table).getAllByRole("row")).toHaveLength(5);
    });
    const failed = within(table).getByRole("row", { name: /Backtest \(calcul\)/ });
    expect(failed).toHaveTextContent("Échoué");
    expect(failed).toHaveTextContent("Trop peu de séances sur la période choisie.");
    expect(within(table).getByRole("link", { name: FIRST.name })).toHaveAttribute(
      "href",
      "/strategies?backtest=b1",
    );
    expect(screen.getByRole("button", { name: /Exporter en CSV/ })).toBeInTheDocument();
  });

  it("montre à côté de l'historique l'aperçu de l'analyse choisie, IA ou manuelle (EXT-234)", async () => {
    stubAnalyses({
      "GET /api/v1/ai/prediction-analyses": () =>
        jsonResponse(200, [fakePredictionAnalysis({ id: "p1", symbol: "AAPL" })]),
    });
    await renderAppAt("/my-analyses");
    const user = userEvent.setup();

    const table = await screen.findByRole("table", { name: "Toutes mes analyses" });
    // Un backtest : analyse manuelle, ses réglages, le rendement de chaque stratégie, sa fiche
    await user.click(within(table).getByRole("button", { name: `Voir l'aperçu de ${FIRST.name}` }));
    expect(
      within(table).getByRole("button", { name: `Voir l'aperçu de ${FIRST.name}` }),
    ).toHaveAttribute("aria-pressed", "true");
    const preview = screen.getByRole("region", { name: FIRST.name });
    expect(preview).toHaveTextContent("Manuelle");
    // L'origine dite une seule fois, pas répétée pour les lecteurs d'écran (EXT-242)
    expect(within(preview).getAllByText(/Lancée et réglée par vous/)).toHaveLength(1);
    expect(
      within(preview).getByRole("region", { name: "Rendement de chaque stratégie" }),
    ).toHaveTextContent("Croisement de moyennes mobiles+23,4 %");
    // Les réglages sont dans l'onglet « Paramètres » du détail (EXT-236)
    await user.click(within(preview).getByRole("tab", { name: "Paramètres" }));
    expect(within(preview).getByRole("region", { name: "Réglages" })).toHaveTextContent(
      "10 000,00 USD",
    );
    expect(within(preview).getByRole("link", { name: "Fiche de KO" })).toHaveAttribute(
      "href",
      "/markets/KO",
    );
    expect(within(preview).getByRole("link", { name: "Rouvrir" })).toHaveAttribute(
      "href",
      "/strategies?backtest=b1",
    );

    // Une prédiction : analyse IA, cours au moment de l'analyse, intervalle et référence naïve
    await user.click(
      within(table).getByRole("button", { name: "Voir l'aperçu de Tendance prévue de AAPL" }),
    );
    const prediction = screen.getByRole("region", { name: "Tendance prévue de AAPL" });
    expect(prediction).toHaveTextContent("IA");
    expect(
      within(prediction).getByRole("region", { name: "Au moment de l'analyse" }),
    ).toHaveTextContent("Dernier cours");
    expect(within(prediction).getByRole("region", { name: "Prévision" })).toHaveTextContent(
      "Référence naïve",
    );
    expect(prediction).not.toHaveTextContent(/Acheter|Vendre|cible/i);
  });

  it("exporte le détail des analyses affichées, une ligne par valeur, et son dictionnaire (EXT-79)", async () => {
    const downloads = captureDownloads();
    stubAnalyses({
      "GET /api/v1/market/jobs": () => jsonResponse(200, [FAILED_BACKTEST_JOB]),
      "GET /api/v1/market/backtests/b2": () =>
        jsonResponse(404, { status: 404, code: "NOT_FOUND", detail: "Backtest introuvable." }),
    });
    await renderAppAt("/my-analyses");
    const user = userEvent.setup();
    await screen.findByRole("link", { name: FIRST.name });

    await user.click(screen.getByText("Exports détaillés"));
    await user.click(await screen.findByRole("button", { name: "Export détaillé (CSV)" }));

    await waitFor(() => {
      expect(downloads.names[0]).toMatch(/^mes-analyses-detail-\d{4}-\d{2}-\d{2}\.csv$/);
    });
    const csv = (await downloads.files[0]?.text()) ?? "";
    const firstDay = FIRST.strategies[0]?.equity[0]?.day ?? "";
    expect(csv).toContain(
      `b1;Backtest;${FIRST.name};KO;${FIRST.createdAt};market-engine;/api/v1/market/backtests/b1;complet;Étapes;strategies[0].equity[0].value;1;${firstDay};`,
    );
    expect(csv).toContain(
      "/api/v1/market/backtests/b2;complet;Lecture impossible;;;;Backtest introuvable.;texte",
    );
    expect(csv).toContain(
      "market-engine;/api/v1/market/jobs/j-failed;résumé;Résultats;error;;;Trop peu de séances",
    );

    await user.click(screen.getByRole("button", { name: "Dictionnaire (CSV)" }));
    expect(downloads.names).toContain("mes-analyses-dictionnaire.csv");
    await user.click(screen.getByText("Dictionnaire des colonnes"));
    expect(screen.getByText("date_etape")).toBeVisible();
    vi.restoreAllMocks();
  });

  it("filtre par type, statut et instrument, et garde les filtres dans l'adresse", async () => {
    stubAnalyses({
      "GET /api/v1/market/jobs": () => jsonResponse(200, [FAILED_BACKTEST_JOB]),
      "GET /api/v1/ai/prediction-analyses": () =>
        jsonResponse(200, [fakePredictionAnalysis({ id: "p1", symbol: "AAPL" })]),
    });
    const { router } = await renderAppAt("/my-analyses");
    const user = userEvent.setup();
    const table = await screen.findByRole("table", { name: "Toutes mes analyses" });
    await waitFor(() => {
      expect(within(table).getAllByRole("row")).toHaveLength(5);
    });

    await user.selectOptions(screen.getByLabelText("Statut"), "FAILED");
    expect(within(table).getAllByRole("row")).toHaveLength(2);
    expect(router.state.location.search).toContain("statut=FAILED");
    await user.selectOptions(screen.getByLabelText("Statut"), "");
    await user.type(screen.getByLabelText("Instrument ou titre"), "aapl");
    expect(within(table).getAllByRole("row")).toHaveLength(2);
    expect(within(table).getByRole("button", { name: "Tendance prévue de AAPL" })).toBeVisible();
    await user.clear(screen.getByLabelText("Instrument ou titre"));
    await user.type(screen.getByLabelText("Instrument ou titre"), "introuvable");
    expect(screen.getByText("Aucune analyse ne correspond")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Retirer les filtres" }));
    expect(router.state.location.search).toBe("");
  });

  it("ouvre dans le détail la première analyse de la liste filtrée, jamais une analyse cachée (EXT-243)", async () => {
    stubAnalyses({
      "GET /api/v1/ai/prediction-analyses": () =>
        jsonResponse(200, [fakePredictionAnalysis({ id: "p1", symbol: "AAPL" })]),
    });
    await renderAppAt("/my-analyses");
    const user = userEvent.setup();
    await screen.findByRole("table", { name: "Toutes mes analyses" });

    // Les deux sens : quelle que soit l'analyse la plus récente, le détail suit le filtre
    await user.type(screen.getByLabelText("Instrument ou titre"), "aapl");
    expect(
      await screen.findByRole("region", { name: "Tendance prévue de AAPL" }),
    ).toBeInTheDocument();
    await user.clear(screen.getByLabelText("Instrument ou titre"));
    await user.type(screen.getByLabelText("Instrument ou titre"), FIRST.name);
    expect(await screen.findByRole("region", { name: FIRST.name })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Tendance prévue de AAPL" })).toBeNull();
  });

  it("masque l’aperçu choisi quand un filtre exclut son analyse", async () => {
    stubAnalyses();
    await renderAppAt("/my-analyses");
    const user = userEvent.setup();
    const table = await screen.findByRole("table", { name: "Toutes mes analyses" });

    await user.click(within(table).getByRole("button", { name: `Voir l'aperçu de ${FIRST.name}` }));
    expect(await screen.findByRole("region", { name: FIRST.name })).toBeVisible();

    await user.type(screen.getByLabelText("Instrument ou titre"), SECOND.name);
    expect(await screen.findByRole("region", { name: SECOND.name })).toBeVisible();
    expect(screen.queryByRole("region", { name: FIRST.name })).not.toBeInTheDocument();

    await user.type(screen.getByLabelText("Instrument ou titre"), " introuvable");
    expect(await screen.findByText("Aucune analyse choisie")).toBeVisible();
    expect(screen.queryByRole("region", { name: SECOND.name })).not.toBeInTheDocument();
  });

  it("un compte neuf apprend où ses calculs apparaîtront", async () => {
    stubAnalyses({ "GET /api/v1/market/backtests": () => jsonResponse(200, []) });
    await renderAppAt("/my-analyses");

    expect(await screen.findByText("Aucune analyse pour l'instant")).toBeVisible();
    expect(screen.getByRole("link", { name: "Tester une stratégie" })).toHaveAttribute(
      "href",
      "/strategies",
    );
  });

  it("dit quand une partie des analyses est indisponible", async () => {
    stubAnalyses({ "GET /api/v1/market/jobs": () => jsonResponse(503, { status: 503 }) });
    await renderAppAt("/my-analyses");

    expect(await screen.findByText("Une partie de vos analyses est indisponible")).toBeVisible();
    // La panne se dit, et se réessaie d'ici (parcours « données indisponibles »)
    expect(screen.getByRole("button", { name: "Réessayer" })).toBeVisible();
  });
});

describe("Mes analyses (UI-09)", () => {
  it("garde mes stress tests : chacun se rouvre et part en PDF", async () => {
    stubAnalyses(
      {
        "GET /api/v1/risk-lab/stress-tests": () =>
          jsonResponse(200, [
            {
              id: "run-1",
              scenarioCode: "RECESSION",
              scenarioName: "Récession",
              computedAt: "2026-11-06T09:00:00Z",
              horizon: 3,
              baseYear: 2024,
              years: [2025, 2026, 2027],
              severity: "MODERATE",
              isPublished: false,
              testedBanks: [],
            },
          ]),
      },
      fakeAccount({ roles: ["ANALYST"], permissions: ["stress_test:run"] }),
    );
    await renderAppAt("/my-analyses?onglet=stress-tests");

    const row = await screen.findByRole("row", { name: /Récession/ });
    // Les vraies années du scénario (EXT-70)
    expect(row).toHaveTextContent("2025 à 2027");
    expect(within(row).getByRole("link", { name: "Récession" })).toHaveAttribute(
      "href",
      "/stress-testing/results/run-1",
    );
    expect(within(row).getByRole("button", { name: "Rapport PDF de Récession" })).toBeEnabled();
  });

  it("garde mes études actuarielles : chacune se rouvre dans son onglet", async () => {
    stubAnalyses(
      {
        "GET /api/v1/risk-lab/actuarial/studies": () =>
          jsonResponse(200, [
            {
              id: "s1",
              tab: "reserving",
              kindLabel: "Provisionnement",
              name: "Responsabilité civile américaine",
              createdAt: "2026-11-06T09:00:00Z",
            },
          ]),
      },
      fakeAccount({ roles: ["ANALYST"], permissions: ["actuarial:use"] }),
    );
    await renderAppAt("/my-analyses?onglet=actuariat");

    const row = await screen.findByRole("row", { name: /Responsabilité civile américaine/ });
    expect(row).toHaveTextContent("Provisionnement");
    expect(
      within(row).getByRole("link", { name: "Responsabilité civile américaine" }),
    ).toHaveAttribute("href", "/actuarial?onglet=reserving&etude=s1");
  });

  it("invite à lancer un premier stress test", async () => {
    stubAnalyses(
      { "GET /api/v1/risk-lab/stress-tests": () => jsonResponse(200, []) },
      fakeAccount({ roles: ["ANALYST"], permissions: ["stress_test:run"] }),
    );
    await renderAppAt("/my-analyses?onglet=stress-tests");

    expect(await screen.findByText("Aucun stress test")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ouvrir le stress testing" })).toHaveAttribute(
      "href",
      "/stress-testing",
    );
  });

  it("garde mes recommandations : le risque avant, et celui de chaque proposition", async () => {
    stubAnalyses({
      "GET /api/v1/ai/portfolio-recommendations/mine": () =>
        jsonResponse(200, [
          {
            id: "r1",
            portfolioId: "p1",
            computedAt: "2026-11-05T09:00:00Z",
            current: {
              method: "CURRENT",
              label: "Actuelle",
              expectedReturn: null,
              volatility: 0.18,
            },
            proposals: [
              {
                method: "RISK_PARITY",
                label: "Parité de risque",
                expectedReturn: null,
                volatility: 0.11,
              },
            ],
          },
        ]),
    });
    await renderAppAt("/my-analyses?onglet=recommandations");

    const table = await screen.findByRole("table", {
      name: "Mes recommandations de portefeuille",
    });
    expect(table).toHaveTextContent(/18,0\s%/);
    expect(table).toHaveTextContent(/Parité de risque : 11,0\s%/);
    expect(within(table).getByRole("link")).toHaveAttribute("href", "/portfolios/p1");
  });

  it("garde mes entraînements de l'agent : chacun se rouvre, face à l'achat conservé", async () => {
    const run = fakeAgentRun();
    stubAnalyses({
      "GET /api/v1/ai/agent-runs": () => jsonResponse(200, [fakeAgentRunSummary(run)]),
    });
    await renderAppAt("/my-analyses?onglet=agent");

    const table = await screen.findByRole("table", { name: "Mes entraînements de l'agent" });
    const row = within(table).getByRole("row", { name: /KO/ });
    expect(row).toHaveTextContent("+8,0 %");
    expect(row).toHaveTextContent("+12,0 %");
    expect(within(row).getByRole("link", { name: "KO" })).toHaveAttribute(
      "href",
      "/ai-agent?run=run-1",
    );
  });

  it("liste mes backtests : rouvrables, exportables en PDF, la meilleure stratégie de chacun", async () => {
    stubAnalyses();
    await renderAppAt("/my-analyses?onglet=backtests");

    const list = await screen.findByRole("table", { name: "Mes backtests" });
    const first = within(list).getByRole("row", { name: /KO du 26\/10\/2021/ });
    expect(first).toHaveTextContent("Croisement de moyennes mobiles");
    expect(first).toHaveTextContent("+23,4 %");
    expect(
      within(first).getByRole("link", { name: "Rouvrir KO du 26/10/2021 au 26/10/2026" }),
    ).toHaveAttribute("href", "/strategies?backtest=b1");
    expect(
      within(first).getByRole("button", { name: "Rapport PDF de KO du 26/10/2021 au 26/10/2026" }),
    ).toBeEnabled();
    expect(screen.getByText("Cochez au moins deux backtests")).toBeInTheDocument();
  });

  it("exporte la liste en CSV : nombres à la virgule, instrument, devise et dates à part", async () => {
    const user = userEvent.setup();
    const files: Blob[] = [];
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: (blob: Blob) => {
        files.push(blob);
        return "blob:export";
      },
    });
    Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: () => undefined });
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
    stubAnalyses();
    await renderAppAt("/my-analyses?onglet=backtests");

    const list = await screen.findByRole("group", { name: "Mes backtests" });
    await user.click(
      within(list.parentElement ?? list).getByRole("button", { name: "Exporter en CSV" }),
    );

    const csv = await files[0]?.text();
    expect(csv).toContain(
      "Backtest;Capital de départ;En tête;Instrument;Devise;Début;Fin;Rendement de la stratégie en tête;Calculé le",
    );
    expect(csv).toContain(
      "KO du 26/10/2021 au 26/10/2026;10000;Croisement de moyennes mobiles;KO;USD;2026-10-22;2026-10-26;0,234;2026-10-31T09:00:12Z",
    );
    vi.restoreAllMocks();
  });

  it("compare deux backtests cochés : courbes en base 100 et mesures côte à côte", async () => {
    const user = userEvent.setup();
    stubAnalyses();
    const { router } = await renderAppAt("/my-analyses?onglet=backtests");

    await user.click(await screen.findByRole("checkbox", { name: "Comparer KO à 5 000 USD" }));
    await user.click(
      screen.getByRole("checkbox", { name: "Comparer KO du 26/10/2021 au 26/10/2026" }),
    );

    expect(
      await screen.findByRole("group", {
        name: "Graphique : valeur de chaque courbe, en base 100",
      }),
    ).toBeInTheDocument();
    // Lettres dans l'ordre du choix ; au départ, la meilleure stratégie de chaque backtest
    expect(
      screen.getByRole("checkbox", { name: /Achat-conservation/, checked: true }),
    ).toBeInTheDocument();
    const metrics = screen.getByRole("table", { name: "Mesures des courbes comparées" });
    expect(
      within(metrics)
        .getAllByRole("columnheader")
        .map((header) => header.textContent),
    ).toEqual([
      expect.stringContaining("Mesure"),
      expect.stringContaining("A · Achat-conservation"),
      expect.stringContaining("B · Croisement de moyennes mobiles"),
    ]);
    // Capitaux différents : la valeur finale n'est pas comparée, le rendement l'est
    expect(within(metrics).getByRole("row", { name: /Valeur finale/ })).not.toHaveTextContent(
      "la meilleure",
    );
    // La première ligne « Rendement » (la suivante est le rendement annualisé)
    expect(within(metrics).getAllByRole("row", { name: /^Rendement/ })[0]).toHaveTextContent(
      "+23,4 % (la meilleure)",
    );
    expect(
      screen.getByText(
        "B · Croisement de moyennes mobiles en tête : +23,4 % sur sa période, frais compris.",
      ),
    ).toBeInTheDocument();
    // La sélection vit dans l'adresse : un rechargement la garde
    expect(router.state.location.search).toBe("?onglet=backtests&compare=b2%2Cb1");
  });

  it("garde deux cases cochées coup sur coup, sans attendre l'adresse", async () => {
    stubAnalyses();
    const { router } = await renderAppAt("/my-analyses?onglet=backtests");
    const second = await screen.findByRole("checkbox", { name: "Comparer KO à 5 000 USD" });
    const first = screen.getByRole("checkbox", { name: "Comparer KO du 26/10/2021 au 26/10/2026" });

    // Chaque case se coche dès le clic, avant que l'adresse ne suive ; le second clic, dans la
    // même tâche, n'efface pas le premier
    fireEvent.click(second);
    expect(second).toBeChecked();
    fireEvent.click(first);
    expect(first).toBeChecked();
    expect(second).toBeChecked();

    await waitFor(() => {
      expect(router.state.location.search).toBe("?onglet=backtests&compare=b2%2Cb1");
    });
  });

  it("rouvre la comparaison depuis son adresse, et ignore un backtest inconnu", async () => {
    stubAnalyses();
    await renderAppAt("/my-analyses?onglet=backtests&compare=b1,inconnu,b2");

    const metrics = await screen.findByRole("table", { name: "Mesures des courbes comparées" });
    expect(within(metrics).getAllByRole("columnheader")).toHaveLength(3);
  });

  it("invite à lancer un premier backtest quand la liste est vide", async () => {
    stubAnalyses({ "GET /api/v1/market/backtests": () => jsonResponse(200, []) });
    await renderAppAt("/my-analyses?onglet=backtests");

    expect(await screen.findByText("Aucun backtest enregistré")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Lancer un backtest" })).toHaveAttribute(
      "href",
      "/strategies",
    );
  });

  it("rouvre une note gardée telle qu'elle était affichée, sans recalcul", async () => {
    const user = userEvent.setup();
    const kept = {
      id: "k1",
      symbol: "KO",
      kind: "ASSET_SCORE",
      createdAt: "2026-10-27T09:00:00Z",
      marketSignals: null,
      assetScore: fakeAssetScore({ symbol: "KO" }),
    };
    stubAnalyses({
      "GET /api/v1/ai/asset-analyses": () => jsonResponse(200, [kept]),
      "GET /api/v1/ai/asset-analyses/k1": () => jsonResponse(200, kept),
    });
    await renderAppAt("/my-analyses?onglet=signaux");

    const table = await screen.findByRole("table", { name: "Mes signaux et notes gardés" });
    expect(table).toHaveTextContent("Risque 72, performance 41");
    await user.click(within(table).getByRole("button", { name: /Rouvrir/ }));

    const dialog = await screen.findByRole("dialog", {
      name: "Risque et performance attendue : KO",
    });
    expect(await within(dialog).findByText("72")).toBeInTheDocument();
  });

  it("rouvre des signaux gardés et dit quand la liste est indisponible", async () => {
    const user = userEvent.setup();
    let isDown = true;
    const kept = {
      id: "k2",
      symbol: "AIR",
      kind: "MARKET_SIGNALS",
      createdAt: "2026-10-27T09:00:00Z",
      marketSignals: fakeMarketSignals(),
      assetScore: null,
    };
    stubAnalyses({
      "GET /api/v1/ai/asset-analyses": () =>
        isDown
          ? jsonResponse(503, { title: "Indisponible", status: 503, detail: "Indisponible." })
          : jsonResponse(200, [kept]),
      "GET /api/v1/ai/asset-analyses/k2": () => jsonResponse(200, kept),
    });
    await renderAppAt("/my-analyses?onglet=signaux");

    const message = await screen.findByText("Vos analyses sont indisponibles pour le moment.");
    isDown = false;
    const state = message.closest("[role='alert']") ?? document.body;
    await user.click(within(state as HTMLElement).getByRole("button", { name: "Réessayer" }));
    const table = await screen.findByRole("table", { name: "Mes signaux et notes gardés" });
    expect(table).toHaveTextContent("Baisse agitée");
    await user.click(within(table).getByRole("button", { name: /Rouvrir/ }));

    const dialog = await screen.findByRole("dialog", {
      name: "Régime et séances inhabituelles : AIR",
    });
    expect(await within(dialog).findByText("Baisse agitée")).toBeInTheDocument();
  });

  it("le dit quand la liste est indisponible, et réessaie", async () => {
    const user = userEvent.setup();
    let isDown = true;
    stubAnalyses({
      "GET /api/v1/market/backtests": () =>
        isDown ? jsonResponse(503, { status: 503 }) : jsonResponse(200, []),
    });
    await renderAppAt("/my-analyses?onglet=backtests");

    expect(
      await screen.findByText("Vos backtests sont indisponibles pour le moment."),
    ).toBeInTheDocument();
    isDown = false;
    await user.click(screen.getByRole("button", { name: "Réessayer" }));
    await waitFor(() => {
      expect(screen.getByText("Aucun backtest enregistré")).toBeInTheDocument();
    });
  });

  it("range les tests de robustesse, chacun rouvert par son adresse (EXT-14, EXT-15)", async () => {
    stubAnalyses({
      "GET /api/v1/market/strategy-studies": () =>
        jsonResponse(200, [
          {
            id: "s1",
            kind: "PATHS",
            name: "Momentum sur KO : 200 chemins",
            createdAt: "2026-11-07T10:00:00Z",
          },
          {
            id: "s2",
            kind: "TUNING",
            name: "Réglage de Momentum sur KO",
            createdAt: "2026-11-07T10:01:00Z",
          },
        ]),
    });
    await renderAppAt("/my-analyses?onglet=robustesse");

    expect(await screen.findByRole("link", { name: /200 chemins/ })).toHaveAttribute(
      "href",
      "/strategies?chemins=s1",
    );
    expect(screen.getByRole("link", { name: "Réglage de Momentum sur KO" })).toHaveAttribute(
      "href",
      "/strategies?reglage=s2",
    );
    expect(screen.getByText("Éventail des chemins")).toBeInTheDocument();
    expect(screen.getByText("Surapprentissage")).toBeInTheDocument();
  });

  it("range les rapports hebdomadaires, téléchargeables (EXT-12)", async () => {
    stubAnalyses({
      "GET /api/v1/weekly-reports": () =>
        jsonResponse(200, [
          {
            id: "r1",
            portfolioId: "p1",
            portfolioName: "Principal",
            firstDay: "2026-10-26",
            lastDay: "2026-11-01",
            createdAt: "2026-11-02T06:00:00Z",
          },
        ]),
    });
    await renderAppAt("/my-analyses?onglet=rapports");

    expect(await screen.findByText("Du 26/10/2026 au 01/11/2026")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Télécharger le rapport de Principal" }),
    ).toBeInTheDocument();
  });

  it("ne demande pas de backtests à un rôle qui n'en lance pas", async () => {
    // Un compte qui calcule en actuariat sans lancer de stratégie (EXT-121)
    const actuary = fakeAccount({
      roles: ["ANALYST"],
      permissions: ["market:read", "academy:learn", "actuarial:use"],
    });
    let isAsked = false;
    stubAnalyses(
      {
        "GET /api/v1/market/backtests": () => {
          isAsked = true;
          return jsonResponse(200, []);
        },
      },
      actuary,
    );
    await renderAppAt("/my-analyses");

    expect(await screen.findByText("Pas de backtest pour votre rôle")).toBeInTheDocument();
    expect(isAsked).toBe(false);
  });

  it("reste fermé au formateur, qui ne lance aucune analyse (EXT-121)", async () => {
    const instructor = fakeAccount({ roles: ["INSTRUCTOR"], permissions: INSTRUCTOR_PERMISSIONS });
    stubAnalyses({}, instructor);
    await renderAppAt("/my-analyses");

    expect(
      await screen.findByRole("heading", { level: 1, name: "Accès non autorisé" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Retour à mon tableau de bord" })).toHaveAttribute(
      "href",
      "/dashboard",
    );
  });

  it("liste mes backtests de paires, chacun rouvrable dans les stratégies avancées", async () => {
    stubAnalyses({
      "GET /api/v1/market/pairs-backtests": () => jsonResponse(200, [FAKE_PAIRS_SUMMARY]),
    });
    await renderAppAt("/my-analyses?onglet=paires");

    const table = await screen.findByRole("table", { name: "Mes backtests de paires" });
    const row = within(table).getByRole("row", { name: new RegExp(FAKE_PAIRS_SUMMARY.name) });
    expect(within(row).getByRole("link", { name: /Rouvrir/ })).toHaveAttribute(
      "href",
      `/academy/advanced-strategies?onglet=paires&resultat=${FAKE_PAIRS_SUMMARY.id}`,
    );
  });
});

describe("Mes prédictions gardées (IA-PRD-01, UI-09)", () => {
  it("liste mes prédictions et rouvre l'une d'elles telle qu'elle était affichée", async () => {
    const user = userEvent.setup();
    const kept = fakePredictionAnalysis();
    stubAnalyses({
      "GET /api/v1/ai/prediction-analyses": () => jsonResponse(200, [kept]),
      "GET /api/v1/ai/prediction-analyses/a1": () => jsonResponse(200, kept),
    });
    await renderAppAt("/my-analyses?onglet=predictions");

    const list = await screen.findByRole("table", { name: "Mes prédictions gardées" });
    const row = within(list).getByRole("row", { name: /KO/ });
    expect(row).toHaveTextContent("Hausse prévue");
    expect(row).toHaveTextContent("+1,20 %");
    await user.click(within(row).getByRole("button", { name: "Rouvrir la prédiction de KO" }));

    const dialog = await screen.findByRole("dialog", { name: "Prédiction gardée : KO" });
    expect(await within(dialog).findByText(/tire la prévision vers le haut/)).toBeInTheDocument();
    expect(dialog).toHaveTextContent("Simulation éducative — pas un conseil en investissement.");
  });

  it("sans prédiction gardée, dit comment en garder une", async () => {
    stubAnalyses();
    await renderAppAt("/my-analyses?onglet=predictions");

    expect(await screen.findByText("Aucune prédiction gardée")).toBeInTheDocument();
  });

  it("montre l'erreur si mes prédictions sont indisponibles", async () => {
    stubAnalyses({
      "GET /api/v1/ai/prediction-analyses": () =>
        jsonResponse(503, { status: 503, detail: "Service indisponible" }),
    });
    await renderAppAt("/my-analyses?onglet=predictions");

    expect(
      await screen.findByText("Vos prédictions sont indisponibles pour le moment."),
    ).toBeInTheDocument();
  });
});

describe("Mes analyses en lectures groupées (NFR-01, ADR-094)", () => {
  /** Les neuf lectures séparées que les deux lectures groupées remplacent. */
  const SEPARATE_READS = [
    "/api/v1/market/backtests",
    "/api/v1/market/strategy-studies",
    "/api/v1/market/pairs-backtests",
    "/api/v1/market/jobs",
    "/api/v1/ai/prediction-analyses",
    "/api/v1/ai/agent-runs",
    "/api/v1/ai/portfolio-recommendations/mine",
    "/api/v1/ai/asset-analyses",
    "/api/v1/ai/jobs",
  ];

  it("lit le moteur de marché et l'IA en une requête chacun, et montre les mêmes analyses", async () => {
    const fetchSpy = stubAnalyses({
      "GET /api/v1/market/jobs": () => jsonResponse(200, [FAILED_BACKTEST_JOB]),
    });
    // Le cache de l'application : la fraîcheur des listes rangées compte ici
    await renderAppAt("/my-analyses", createAppQueryClient());

    const table = await screen.findByRole("table", { name: "Toutes mes analyses" });
    await waitFor(() => {
      expect(within(table).getAllByRole("row")).toHaveLength(4);
    });
    const paths = fetchSpy.mock.calls.map(([input]) => new URL(input, "http://localhost").pathname);
    expect(paths.filter((path) => path === "/api/v1/market/my-analyses")).toHaveLength(1);
    expect(paths.filter((path) => path === "/api/v1/ai/my-analyses")).toHaveLength(1);
    expect(paths.filter((path) => SEPARATE_READS.includes(path))).toEqual([]);
  });

  it("relit chaque liste seule si une lecture groupée échoue", async () => {
    const fetchSpy = stubAnalyses({
      "GET /api/v1/market/my-analyses": () => jsonResponse(503, { status: 503 }),
    });
    await renderAppAt("/my-analyses", createAppQueryClient());

    const table = await screen.findByRole("table", { name: "Toutes mes analyses" });
    await waitFor(() => {
      expect(within(table).getByRole("link", { name: FIRST.name })).toBeInTheDocument();
    });
    const paths = fetchSpy.mock.calls.map(([input]) => new URL(input, "http://localhost").pathname);
    expect(paths).toContain("/api/v1/market/backtests");
  });
});
