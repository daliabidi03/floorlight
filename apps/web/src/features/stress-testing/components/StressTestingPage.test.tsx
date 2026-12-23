import { screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import type {
  BankDetailResponse,
  BankGapResponse,
  BankSummaryResponse,
  HeatRowResponse,
  ModelComparisonResponse,
  RankedScenarioResponse,
  ScenarioResponse,
  ShockBoundsResponse,
  StressExplanationsResponse,
  StressRunResponse,
} from "@/shared/lib/api/generated/risk-lab";
import {
  fakeAccount,
  type FakeHandler,
  sentJson,
  sessionHandlers,
  stubPlatform,
} from "@/test/fake-api";
import { captureDownloads } from "@/test/downloads";
import { FAKE_STRESS_GUIDE } from "@/test/fake-stress-guide";
import { jsonResponse, renderAppAt } from "@/test/render";
import { NO_ANALYSES, SUMMARY_EXTRAS } from "@/test/fake-stress-analyses";

const ANALYST = fakeAccount({ roles: ["ANALYST"], permissions: ["stress_test:run"] });
const INDICATORS: BankSummaryResponse["indicators"] = [
  { code: "SOLVENCY_RATIO", label: "Ratio de solvabilité", value: 0.134 },
  { code: "NPL_RATIO", label: "Financements non performants", value: 0.067 },
  { code: "COST_OF_RISK", label: "Coût du risque", value: 0.0104 },
  { code: "ROA", label: "ROA", value: 0.0101 },
  { code: "ROE", label: "ROE", value: 0.112 },
  { code: "NET_MARGIN", label: "Marge nette de financement", value: 0.0368 },
  { code: "LIQUIDITY_RATIO", label: "Actifs liquides sur dépôts", value: 0.126 },
];
const ISLAMIC: BankSummaryResponse = {
  code: "ISLAMIC-SECTOR",
  name: "Banques islamiques tunisiennes (3)",
  bankType: "ISLAMIC",
  origin: "REPORTED",
  totalAssets: 12378.07,
  baseYear: 2024,
  indicators: INDICATORS,
};
const FICTIONAL: BankSummaryResponse = {
  ...ISLAMIC,
  code: "ISLAMIC-A",
  name: "Banque islamique A",
  origin: "SYNTHETIC",
};
const CONVENTIONAL: BankSummaryResponse = {
  ...ISLAMIC,
  code: "CONVENTIONAL-SECTOR",
  name: "Banques conventionnelles tunisiennes (19)",
  bankType: "CONVENTIONAL",
  origin: "COMPUTED",
};
const DETAIL: BankDetailResponse = {
  ...ISLAMIC,
  fullName: ISLAMIC.name,
  balance: [{ label: "Financements", amount: 9068 }],
  assumptions: ["Fonds propres déduits du résultat net et du ROE publiés."],
  reported: [
    {
      year: 2024,
      label: "Ratio de solvabilité",
      value: 13.4,
      unit: "%",
      table: "Tableau 39",
      page: 59,
    },
  ],
  source: {
    name: "Banque centrale de Tunisie",
    url: "https://www.bct.gov.tn/rapport.pdf",
    licence: "Usage personnel, source citée",
  },
};

const SCENARIO: ScenarioResponse = {
  code: "RECESSION",
  kind: "PREDEFINED",
  name: "Récession",
  description: "La croissance perd 4 points, puis 2.",
  horizon: 3,
  years: [2025, 2026, 2027],
  shocks: [
    { variable: "GDP_GROWTH", label: "Croissance du PIB", unit: "points", values: [-4, -2, 0] },
  ],
};
const RUN: StressRunResponse = {
  ...SUMMARY_EXTRAS,
  ...NO_ANALYSES,
  id: "run-1",
  scenarioCode: "RECESSION",
  scenarioName: "Récession",
  computedAt: "2026-11-06T09:00:00Z",
  horizon: 3,
  baseYear: 2024,
  years: [2025, 2026, 2027],
  scenarioDescription: "La croissance perd 4 points, puis 2.",
  shocks: SCENARIO.shocks,
  gdpSensitivity: -0.009,
  unemploymentSensitivity: 0.075,
  rateSensitivity: 0,
  method: "Bilan statique.",
  banks: [
    {
      bankCode: "ISLAMIC-SECTOR",
      bankName: "Banques islamiques tunisiennes (3)",
      bankType: "ISLAMIC",
      origin: "REPORTED",
      indicators: [
        {
          code: "SOLVENCY_RATIO",
          label: "Ratio de solvabilité",
          start: 0.134,
          values: [0.126, 0.118, 0.095],
          zones: ["GREEN", "ORANGE", "RED"],
        },
      ],
      creditLosses: 120,
      marketLosses: 30,
      revenueLosses: 10,
      absorbedByDepositors: 18,
      equityImpact: -160,
      capitalNeed: 42,
      resilienceScore: 0,
      yearsBeforeBreach: 3,
      breachYear: 2027,
      worstZone: "RED",
      currency: "TND",
      profileNote: null,
    },
  ],
};

const BOUNDS: ShockBoundsResponse[] = [
  {
    variable: "POLICY_RATE",
    label: "Taux d'intérêt",
    minimum: -5,
    maximum: 15,
    unit: "points",
    years: [2025, 2026, 2027],
  },
];
const RANKED: RankedScenarioResponse = {
  code: "RECESSION",
  name: "Récession",
  severity: 4.2,
  plausibility: 38,
  weight: 1.6,
  consequence: "La solvabilité perd 4,2 points et reste au-dessus du minimum.",
};

const HEAT_ROW: HeatRowResponse = {
  code: "RECESSION",
  name: "Récession",
  cells: [
    {
      code: "SOLVENCY_RATIO",
      label: "Ratio de solvabilité",
      worst: 0.095,
      change: -0.039,
      zone: "RED",
    },
  ],
};

const EXPLANATIONS: StressExplanationsResponse = {
  method: "Valeur de Shapley exacte.",
  panel: [
    { code: "ISLAMIC-SECTOR", name: "Banques islamiques tunisiennes (3)", solvencyPoints: -3.9 },
    { code: "ISLAMIC-A", name: "Banque islamique A", solvencyPoints: -2.1 },
  ],
  banks: [
    {
      bankCode: "ISLAMIC-SECTOR",
      bankName: "Banques islamiques tunisiennes (3)",
      solvencyPoints: -3.9,
      contributions: [
        { code: "POLICY_RATE", label: "Taux d'intérêt", points: -2.9 },
        { code: "UNEMPLOYMENT", label: "Chômage", points: -1 },
      ],
      driversAnswer:
        "Le choc « taux d'intérêt » explique 74 % de la baisse de solvabilité : 2,9 points sur les 3,9 perdus.",
      channels: [
        {
          code: "MARKET",
          label: "Marché",
          amount: 228,
          share: 0.7,
          indicator: "Titres : 12,0 % du bilan",
        },
      ],
      channelsAnswer: "Le canal marché pèse le plus : 228 MDT, soit 70,0 % des pertes.",
    },
  ],
};
const GAP: BankGapResponse = {
  firstName: "Banque islamique A",
  secondName: "Banques islamiques tunisiennes (3)",
  firstPoints: -2.1,
  secondPoints: -3.9,
  contributions: [{ code: "MARKET_BOOK", label: "Titres et biens loués", points: -1.8 }],
  answer: "Écart de 1,8 point en défaveur de Banques islamiques tunisiennes (3).",
  method: "Valeur de Shapley exacte.",
};

const COMPARISON: ModelComparisonResponse = {
  id: "c1",
  computedAt: "2026-11-06T09:00:00Z",
  trainRows: 1817,
  testRows: 1370,
  lastTrainingYear: 2006,
  lastTestYear: 2010,
  seed: 20261106,
  mlflowRunId: "run-1",
  method: "Apprentissage jusqu'en 2006.",
  targets: [
    {
      target: "npl_change",
      label: "Variation des créances classées",
      scores: [{ family: "NAIVE", label: "Référence", rmse: 2.292, mae: 1.239, r2: -0.064 }],
      bestFamily: "NAIVE",
      beatsReference: false,
      importance: [{ feature: "npl_before", label: "les créances", importance: 0.35 }],
    },
  ],
};

function stubBanks(handlers: Record<string, FakeHandler> = {}) {
  return stubPlatform({
    ...sessionHandlers(ANALYST),
    "GET /api/v1/risk-lab/banks": () => jsonResponse(200, [CONVENTIONAL, ISLAMIC, FICTIONAL]),
    "GET /api/v1/risk-lab/banks/ISLAMIC-SECTOR": () => jsonResponse(200, DETAIL),
    "GET /api/v1/risk-lab/scenarios": () => jsonResponse(200, [SCENARIO]),
    "GET /api/v1/risk-lab/stress-tests": () => jsonResponse(200, []),
    "GET /api/v1/risk-lab/scenarios/bounds": () => jsonResponse(200, BOUNDS),
    "GET /api/v1/risk-lab/model-comparisons/latest": () => jsonResponse(200, { comparison: null }),
    "GET /api/v1/risk-lab/scenarios/rankings/CONVENTIONAL-SECTOR": () =>
      jsonResponse(200, [RANKED]),
    "GET /api/v1/risk-lab/scenarios/rankings/ISLAMIC-SECTOR": () => jsonResponse(200, [RANKED]),
    "GET /api/v1/risk-lab/scenarios/heatmaps/CONVENTIONAL-SECTOR": () =>
      jsonResponse(200, [HEAT_ROW]),
    "GET /api/v1/risk-lab/stress-tests/run-1/explanations": () => jsonResponse(200, EXPLANATIONS),
    "GET /api/v1/risk-lab/stress-guide": () => jsonResponse(200, FAKE_STRESS_GUIDE),
    "GET /api/v1/risk-lab/stress-tests/run-1/bank-gaps": () => jsonResponse(200, GAP),
    ...handlers,
  });
}

/** Le guide et la démonstration s'ouvrent dans un panneau, depuis l'en-tête (EXT-212). */
async function openGuide(user: UserEvent) {
  await user.click(await screen.findByRole("button", { name: "Guide & Documentation" }));
  return screen.findByRole("dialog", { name: "Guide & Documentation" });
}

/** La bibliothèque est repliée sous le terminal (EXT-223) : l'ouvrir, puis l'un de ses onglets. */
async function openLibrary(user: UserEvent, tab: string) {
  await user.click(await screen.findByRole("button", { name: "Bibliothèque" }));
  await user.click(screen.getByRole("tab", { name: tab }));
}

describe("Stress testing compris en 5 secondes (EXT-91)", () => {
  it("dit en une phrase ce que fait la page, puis le principe : Banque + Scénario → Moteur → Résultat (EXT-161)", async () => {
    const user = userEvent.setup();
    stubBanks();
    await renderAppAt("/stress-testing");
    await openGuide(user);

    expect(
      await screen.findByText("On simule une crise sur une banque pour voir si elle reste solide."),
    ).toBeVisible();
    const chain = screen.getByRole("list", { name: "Le principe d'un stress test" });
    for (const title of ["Banque", "Scénario", "Moteur", "Résultat"]) {
      expect(within(chain).getByText(title)).toBeVisible();
    }
    // Les trois origines d'un scénario, une phrase chacune (EXT-162)
    const sources = within(chain).getByRole("list", { name: "Les trois origines d'un scénario" });
    expect(within(sources).getAllByRole("listitem")).toHaveLength(3);
    expect(sources).toHaveTextContent(/Crise rejouée.*Scénario publié.*Scénario personnalisé/);
    expect(
      screen.getByText("Le moteur est le même pour les trois origines : seuls les chocs changent."),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Démo guidée" })).toBeEnabled();
  });

  it("donne le verdict d'abord : « Fragile », la solvabilité avant et au pire, le minimum de la BCT", async () => {
    stubBanks({
      "GET /api/v1/risk-lab/stress-tests": () => jsonResponse(200, [RUN]),
      "GET /api/v1/risk-lab/stress-tests/run-1": () => jsonResponse(200, RUN),
    });
    await renderAppAt("/stress-testing");

    const verdict = await screen.findByRole("article", {
      name: "Banques islamiques tunisiennes (3) : Fragile",
    });
    expect(within(verdict).getByText("Fragile")).toBeVisible();
    // EXT-218 : la solvabilité finale, son plus bas et le minimum ; la conformité dite à part
    expect(verdict).toHaveTextContent(/plus bas 9,5\s%.*minimum 10,0\s%/);
    expect(verdict).toHaveTextContent(/La solvabilité passe sous 10,0\s% en 2027\./);
    expect(verdict).toHaveTextContent("Sous le minimum réglementaire de solvabilité");
  });

  it("après un calcul, met le verdict en tête et la configuration juste dessous (EXT-243)", async () => {
    stubBanks({
      "GET /api/v1/risk-lab/stress-tests": () => jsonResponse(200, [RUN]),
      "GET /api/v1/risk-lab/stress-tests/run-1": () => jsonResponse(200, RUN),
    });
    await renderAppAt("/stress-testing");

    const verdict = await screen.findByRole("article", {
      name: "Banques islamiques tunisiennes (3) : Fragile",
    });
    expect(screen.queryByRole("form", { name: "Lancer un stress test" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByText("Configurer un nouveau stress test"));
    const form = await screen.findByRole("form", { name: "Lancer un stress test" });
    // Le verdict précède la configuration dans la page
    expect(verdict.compareDocumentPosition(form) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(document.querySelector("[data-primary]")?.contains(verdict)).toBe(true);
  });

  it("ouvre la configuration pour une relance préremplie par l’adresse", async () => {
    stubBanks({
      "GET /api/v1/risk-lab/stress-tests": () => jsonResponse(200, [RUN]),
      "GET /api/v1/risk-lab/stress-tests/run-1": () => jsonResponse(200, RUN),
    });
    await renderAppAt(`/stress-testing?scenarios=${SCENARIO.code}`);

    const form = await screen.findByRole("form", { name: "Lancer un stress test" });
    expect(within(form).getByText(SCENARIO.name)).toBeVisible();
  });

  it("attend le dernier test avant de montrer la configuration : rien ne descend à son arrivée (EXT-243)", async () => {
    let answerRun: () => void = () => undefined;
    let isRunAsked = false;
    stubBanks({
      "GET /api/v1/risk-lab/stress-tests": () => jsonResponse(200, [RUN]),
      "GET /api/v1/risk-lab/stress-tests/run-1": () => {
        isRunAsked = true;
        return new Promise<Response>((resolve) => {
          answerRun = () => {
            resolve(jsonResponse(200, RUN));
          };
        });
      },
    });
    await renderAppAt("/stress-testing");

    // La liste est lue, le dernier test pas encore : ni la configuration ni l'invitation à lancer
    // un premier test, que le verdict pousserait ensuite vers le bas (décalage de 0,35 relevé)
    await waitFor(() => {
      expect(isRunAsked).toBe(true);
    });
    expect(screen.queryByRole("form", { name: "Lancer un stress test" })).not.toBeInTheDocument();
    expect(screen.queryByText("Aucun stress test pour l'instant")).not.toBeInTheDocument();

    answerRun();
    await screen.findByRole("article", { name: "Banques islamiques tunisiennes (3) : Fragile" });
    await userEvent.click(screen.getByText("Configurer un nouveau stress test"));
    expect(await screen.findByRole("form", { name: "Lancer un stress test" })).toBeInTheDocument();
    expect(screen.queryByText("Aucun stress test pour l'instant")).not.toBeInTheDocument();
  });

  it("sans test, met la configuration d'abord, pour lancer le premier (EXT-243)", async () => {
    stubBanks();
    await renderAppAt("/stress-testing");

    const form = await screen.findByRole("form", { name: "Lancer un stress test" });
    expect(document.querySelector("[data-primary]")?.contains(form)).toBe(true);
    expect(screen.getByText("Aucun stress test pour l'instant")).toBeInTheDocument();
  });

  it("la démo guidée lance la hausse des taux, puis montre les quatre étapes une par une", async () => {
    const user = userEvent.setup();
    const fetchSpy = stubBanks({
      "POST /api/v1/risk-lab/stress-tests": () =>
        jsonResponse(202, { jobId: "job-demo", status: "QUEUED", progress: 0 }),
      "GET /api/v1/risk-lab/jobs/job-demo": () =>
        jsonResponse(200, {
          jobId: "job-demo",
          kind: "STRESS_TEST",
          status: "SUCCEEDED",
          progress: 100,
          message: "Terminé",
          resultId: "run-1",
          error: null,
          createdAt: "2026-11-12T20:00:00Z",
          startedAt: "2026-11-12T20:00:00Z",
          finishedAt: "2026-11-12T20:00:05Z",
        }),
      "GET /api/v1/risk-lab/stress-tests/run-1": () =>
        jsonResponse(200, { ...RUN, scenarioName: "Hausse des taux" }),
    });
    await renderAppAt("/stress-testing");
    await openGuide(user);
    // La démonstration et le guide partagent le panneau : le guide a aussi ses étapes
    const intro = screen.getByRole("region", {
      name: "On simule une crise sur une banque pour voir si elle reste solide.",
    });

    await user.click(await within(intro).findByRole("button", { name: "Démo guidée" }));
    await waitFor(() => {
      const call = fetchSpy.mock.calls.find(
        ([url, init]) => url.endsWith("/stress-tests") && init?.method === "POST",
      );
      expect(sentJson(call?.[1])).toEqual({
        bankCodes: ["CONVENTIONAL-SECTOR"],
        scenarioCodes: ["RATE_SHOCK"],
        severity: "MODERATE",
      });
    });
    const chain = screen.getByRole("list", { name: "Le principe d'un stress test" });
    // Première étape : la banque ; les suivantes attendent leur tour
    expect(
      await within(chain).findByText(/vues comme une seule : solvabilité de 13,4\s%/),
    ).toBeVisible();
    expect(within(chain).queryByText(/hausse des taux/)).not.toBeInTheDocument();
    for (let step = 0; step < 3; step += 1) {
      await user.click(within(intro).getByRole("button", { name: "Étape suivante" }));
    }
    expect(within(chain).getByText(/Crise : hausse des taux, de 2025 à 2027\./)).toBeVisible();
    expect(within(chain).getByText(/tombe à 9,5\s% au plus bas/)).toBeVisible();
    expect(within(chain).getByText(/^Fragile : la solvabilité passe sous 10,0/)).toBeVisible();
    // La dernière étape n'a plus de bouton « suivante » ; le verdict complet suit
    expect(within(intro).queryByRole("button", { name: "Étape suivante" })).not.toBeInTheDocument();
    expect(screen.getByText("Étape 4 sur 4", { selector: "[aria-live]" })).toBeInTheDocument();
  });
});

describe("Stress testing : le panel de banques (ST-BNK-01)", () => {
  it("« Comprendre » répond à chaque question, avec un schéma et ses sources (EXT-69)", async () => {
    const user = userEvent.setup();
    stubBanks();
    await renderAppAt("/stress-testing");
    await openGuide(user);

    // Les parties du guide, chacune atteignable d'un clic
    const parts = await screen.findByRole("navigation", { name: "Parties du guide" });
    expect(within(parts).getAllByRole("link")).toHaveLength(8);
    expect(screen.getByText("Pourquoi un stress test ?")).toBeVisible();
    // Le calcul en schéma : quatre étapes dans l'ordre
    const chain = screen.getByRole("list", { name: "Le calcul d'un stress test, étape par étape" });
    expect(within(chain).getAllByRole("listitem")).toHaveLength(4);
    expect(screen.getByText(/Les bilans de fin 2024, puis 2025, 2026, 2027/)).toBeVisible();
    // Un indicateur : seuils, origine, banques au départ
    expect(
      screen.getByText("Chez une banque islamique : Financements non performants"),
    ).toBeVisible();
    expect(screen.getAllByText("Règle de la BCT")[0]).toBeVisible();
    // « Hausse des taux » : ses variables en vraies années, d'où viennent ses valeurs
    const rates = screen.getByRole("table", {
      name: "Les écarts de « Hausse des taux », par année",
    });
    expect(within(rates).getByRole("columnheader", { name: "2027" })).toBeInTheDocument();
    const rateRow = within(rates).getByRole("row", { name: /Taux d'intérêt, en points/ });
    expect(rateRow).toHaveTextContent("+3");
    expect(rateRow).toHaveTextContent("+2");
    // Les banques et leurs sites officiels ; une banque fictive le dit
    const banks = screen.getByRole("table", { name: "Les banques du panel et pourquoi" });
    expect(within(banks).getByRole("link", { name: /Banque Zitouna/ })).toHaveAttribute(
      "href",
      "https://www.banquezitouna.com",
    );
    // Les banques fictives, dites une seule fois, hors du tableau des banques publiées
    expect(within(banks).queryByText(/Banque islamique A/)).not.toBeInTheDocument();
    expect(screen.getByText(/Banque islamique A :/)).toBeVisible();
    // Les modèles : ce qu'ils ont appris
    expect(screen.getByText("+7,5 %")).toBeVisible();
  });

  it("dit quand le guide ne se charge pas, et propose de réessayer", async () => {
    const user = userEvent.setup();
    stubBanks({
      "GET /api/v1/risk-lab/stress-guide": () =>
        jsonResponse(503, { status: 503, detail: "Le risk-lab ne répond pas." }),
    });
    await renderAppAt("/stress-testing");
    await openGuide(user);

    expect(await screen.findByText("Le risk-lab ne répond pas.")).toBeVisible();
    expect(screen.getByRole("button", { name: /Réessayer/ })).toBeEnabled();
  });

  it("range chaque scénario sous son origine : crise rejouée, publié ou personnalisé (EXT-71, EXT-162)", async () => {
    const user = userEvent.setup();
    stubBanks({
      "GET /api/v1/risk-lab/scenarios": () =>
        jsonResponse(200, [
          SCENARIO,
          { ...SCENARIO, code: "shared-1", kind: "SHARED", name: "Choc publié" },
        ]),
    });
    await renderAppAt("/stress-testing");
    // Les scénarios sont dans le tiroir « Paramètres » de la case du scénario (EXT-215)
    await user.click(await screen.findByRole("button", { name: "Paramètres" }));
    await user.click(await screen.findByRole("tab", { name: "Scénarios publiés" }));

    // Publié par l'administration ou par la plateforme : la même origine, une hypothèse écrite
    const published = await screen.findByRole("group", { name: "Scénario publié" });
    expect(within(published).getByRole("button", { name: "Choc publié" })).toBeInTheDocument();
    expect(within(published).getByRole("button", { name: SCENARIO.name })).toBeInTheDocument();
    expect(published).toHaveTextContent("L'hypothèse d'un superviseur ou de l'administration.");
    expect(screen.queryByRole("group", { name: "Scénario personnalisé" })).not.toBeInTheDocument();
  });

  it("sépare les deux types de banques, et dit d'où viennent les chiffres", async () => {
    const user = userEvent.setup();
    stubBanks();
    await renderAppAt("/stress-testing");
    await openLibrary(user, "Banques");

    const islamic = await screen.findByRole("table", { name: "Banques islamiques du panel" });
    expect(within(islamic).getByRole("row", { name: /islamique A/ })).toHaveTextContent("Synth");
    expect(islamic).toHaveTextContent(/13,4\s%/);
    expect(islamic).toHaveTextContent("Non performants");
    expect(
      screen.getByRole("table", { name: "Banques conventionnelles du panel" }),
    ).toHaveTextContent("Créances classées");
  });

  it("ouvre une banque : bilan, hypothèses, tableau et page du rapport", async () => {
    const user = userEvent.setup();
    stubBanks();
    await renderAppAt("/stress-testing");

    await openLibrary(user, "Banques");
    const panel = await screen.findByRole("table", { name: "Banques islamiques du panel" });
    await user.click(
      within(panel).getByRole("button", { name: "Banques islamiques tunisiennes (3)" }),
    );

    const dialog = await screen.findByRole("dialog");
    // L'année des bilans vient de l'API (EXT-70)
    expect(within(dialog).getByText("Bilan de fin 2024, en millions de dinars.")).toBeVisible();
    expect(await within(dialog).findByText(/9\s068 MDT/)).toBeInTheDocument();
    // Les hypothèses s'ouvrent à la demande : moins de texte d'emblée (EXT-177)
    await user.click(within(dialog).getByRole("button", { name: "Ce qui est supposé" }));
    expect(dialog).toHaveTextContent("Fonds propres déduits");
    await user.click(within(dialog).getByRole("button", { name: "Ce que publie la BCT" }));
    expect(await within(dialog).findByText("Tableau 39, page 59")).toBeInTheDocument();
    expect(within(dialog).getByRole("link")).toHaveAttribute(
      "href",
      "https://www.bct.gov.tn/rapport.pdf",
    );
  });

  it("habille « Lancer le test » de la couleur de l'action principale, jamais du vert des gains (AUD-32)", async () => {
    stubBanks({});
    await renderAppAt("/stress-testing");

    const tile = await screen.findByRole("region", { name: "Lancer le test" });
    const classes = [tile, ...tile.querySelectorAll("*")].map(
      (element) => element.getAttribute("class") ?? "",
    );
    expect(classes.join(" ")).not.toMatch(/\b[a-z:-]*gain\b/);
    // Un bouton principal, plus une case teintée (EXT-242, B.4) : la couleur de l'action principale
    expect(within(tile).getByRole("button", { name: "Lancer le test" })).toHaveClass(
      "bg-button-primary",
    );
  });

  it("lance un stress test sur les deux profils réels, par défaut", async () => {
    const user = userEvent.setup();
    const fetchSpy = stubBanks({
      "POST /api/v1/risk-lab/stress-tests": () =>
        jsonResponse(202, { jobId: "job-1", status: "QUEUED", progress: 0 }),
      "GET /api/v1/risk-lab/jobs/job-1": () =>
        jsonResponse(200, { jobId: "job-1", status: "RUNNING", progress: 30, message: "Calcul" }),
    });
    await renderAppAt("/stress-testing");

    await user.click(await screen.findByRole("button", { name: "Lancer le test" }));

    await waitFor(() => {
      const call = fetchSpy.mock.calls.find(
        ([url, init]) => url.endsWith("/stress-tests") && init?.method === "POST",
      );
      expect(sentJson(call?.[1])).toEqual({
        bankCodes: ["CONVENTIONAL-SECTOR", "ISLAMIC-SECTOR"],
        scenarioCodes: ["RECESSION"],
        severity: "MODERATE",
      });
    });
  });

  it("montre le dernier stress test : avant, après, pertes et zones", async () => {
    const user = userEvent.setup();
    stubBanks({
      "GET /api/v1/risk-lab/stress-tests": () => jsonResponse(200, [RUN]),
      "GET /api/v1/risk-lab/stress-tests/run-1": () => jsonResponse(200, RUN),
    });
    await renderAppAt("/stress-testing");
    // Chaque banque, avant et après : l'onglet « Résultats complets » des données détaillées (EXT-223)
    await user.click(await screen.findByText("Explorer les données du stress test"));
    await user.click(await screen.findByRole("tab", { name: "Résultats complets" }));

    const table = await screen.findByRole("table", {
      name: "Avant et après le scénario : Banques islamiques tunisiennes (3)",
    });
    expect(table).toHaveTextContent(/13,4\s%/);
    expect(table).toHaveTextContent(/9,5\s%/);
    expect(table).toHaveTextContent("Rouge");
    // Les vraies années (EXT-70) : les colonnes et l'année où le minimum est franchi
    expect(within(table).getByRole("columnheader", { name: "2027" })).toBeInTheDocument();
    expect(screen.getByText(/passe sous le minimum en 2027/)).toBeInTheDocument();
    expect(screen.queryByText(/Année \d/)).not.toBeInTheDocument();
    expect(screen.getByText(/absorbent/)).toHaveTextContent(/18 MDT/);
    expect(screen.getByText("Alerte de vulnérabilité")).toBeVisible();
    expect(
      screen.getByText("Une banque atteint la zone rouge : Banques islamiques tunisiennes (3)."),
    ).toBeVisible();
  });

  it("montre les trajectoires, l'export PDF, et chaque type de banque (ST-RES-01, 02, 06)", async () => {
    const user = userEvent.setup();
    const report = new Blob(["%PDF-"]);
    const twoTypes = {
      ...RUN,
      banks: RUN.banks.flatMap((bank) => [
        bank,
        { ...bank, bankCode: "C", bankName: "Banque C", bankType: "CONVENTIONAL" as const },
      ]),
    };
    const downloads = captureDownloads();
    stubBanks({
      "GET /api/v1/risk-lab/stress-tests": () => jsonResponse(200, [twoTypes]),
      "GET /api/v1/risk-lab/stress-tests/run-1": () => jsonResponse(200, twoTypes),
      "GET /api/v1/risk-lab/stress-tests/run-1/report.pdf": () =>
        new Response(report, { status: 200, headers: { "Content-Type": "application/pdf" } }),
    });
    await renderAppAt("/stress-testing");

    await user.click(await screen.findByText("Explorer les données du stress test"));
    expect(
      await screen.findByRole("heading", { name: "Comment chaque indicateur évolue" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("group", { name: /ratio de solvabilité de chaque banque/ }),
    ).toBeVisible();
    // La comparaison par type : l'onglet « Par type de banque » des données détaillées (EXT-223)
    await user.click(screen.getByRole("tab", { name: "Par type de banque" }));
    expect(screen.getByRole("table", { name: "Comparaison par type de banque" })).toHaveTextContent(
      /-3,9\spts/,
    );
    expect(screen.getByText(/perdent autant de solvabilité/)).toBeInTheDocument();

    // Le rapport PDF est dans l'en-tête du terminal : « Exporter le rapport » (EXT-212)
    await user.click(screen.getByRole("button", { name: /^Exporter le rapport/ }));
    await waitFor(() => {
      expect(downloads.names).toEqual(["stress-test-rapport.pdf"]);
    });
  });

  it("répond à chaque question par une phrase et son graphique (XAI-ST-02 à 06)", async () => {
    stubBanks({
      "GET /api/v1/risk-lab/stress-tests": () => jsonResponse(200, [RUN]),
      "GET /api/v1/risk-lab/stress-tests/run-1": () => jsonResponse(200, RUN),
    });
    await renderAppAt("/stress-testing");

    await userEvent.click(await screen.findByText("Comparer les banques et expliquer les pertes"));
    const panel = await screen.findByRole("region", { name: "Explainable AI & vulnérabilité" });
    expect(
      await within(panel).findByText(/Le choc « taux d'intérêt » explique 74 %/),
    ).toBeVisible();
    expect(within(panel).getByText(/Le canal marché pèse le plus/)).toBeVisible();
    expect(
      await within(panel).findByRole("heading", {
        name: "Pourquoi cette banque est-elle plus vulnérable ?",
      }),
    ).toBeVisible();
    expect(
      within(panel).getByRole("heading", {
        name: "Qu'est-ce qui sépare une banque conventionnelle d'une banque islamique ?",
      }),
    ).toBeVisible();
    expect(
      within(panel).getByRole("heading", {
        name: "Pourquoi ces deux banques divergent-elles ?",
      }),
    ).toBeVisible();
    expect(within(panel).getAllByText(/en défaveur de/)).toHaveLength(3);
    // Règle 19 : chaque réponse sort d'un scénario, chaque carte le dit
    expect(within(panel).getAllByText("Simulé")).toHaveLength(5);
  });

  it("garde le reste de la réponse quand une explication échoue", async () => {
    stubBanks({
      "GET /api/v1/risk-lab/stress-tests": () => jsonResponse(200, [RUN]),
      "GET /api/v1/risk-lab/stress-tests/run-1": () => jsonResponse(200, RUN),
      "GET /api/v1/risk-lab/stress-tests/run-1/explanations": () =>
        jsonResponse(503, { detail: "Le calcul ne répond pas." }),
    });
    await renderAppAt("/stress-testing");

    await userEvent.click(await screen.findByText("Comparer les banques et expliquer les pertes"));
    const panel = await screen.findByRole("region", { name: "Explainable AI & vulnérabilité" });
    expect(await within(panel).findByRole("button", { name: /Réessayer/ })).toBeVisible();
    expect(screen.getByRole("region", { name: "Évolution des indicateurs" })).toBeVisible();
    await userEvent.click(screen.getByText("Explorer les données du stress test"));
    expect(
      await screen.findByRole("heading", { name: "Comment chaque indicateur évolue" }),
    ).toBeVisible();
  });

  it("n'affiche pas de comparaison quand le test ne compte qu'un type de banque", async () => {
    stubBanks({
      "GET /api/v1/risk-lab/stress-tests": () => jsonResponse(200, [RUN]),
      "GET /api/v1/risk-lab/stress-tests/run-1": () => jsonResponse(200, RUN),
    });
    await renderAppAt("/stress-testing");

    const user = userEvent.setup();
    await user.click(await screen.findByText("Explorer les données du stress test"));
    await user.click(await screen.findByRole("tab", { name: "Par type de banque" }));
    expect(
      screen.getByText("Ce test ne compte qu'un type de banque : rien à comparer."),
    ).toBeVisible();
    expect(
      screen.queryByRole("table", { name: "Comparaison par type de banque" }),
    ).not.toBeInTheDocument();
  });

  it("carte de chaleur : chaque case dit sa valeur et sa zone en toutes lettres (ST-RES-05)", async () => {
    const user = userEvent.setup();
    stubBanks();
    await renderAppAt("/stress-testing");
    await openLibrary(user, "Scénarios");

    const heatmap = await screen.findByRole("table", { name: "Scénarios et indicateurs" });
    const row = within(heatmap).getByRole("row", { name: /Récession/ });
    expect(row).toHaveTextContent(/9,5\s%/);
    expect(row).toHaveTextContent("Rouge");
    expect(
      screen.getByText(/Scénario le plus dur : Récession, avec un indicateur en zone rouge/),
    ).toBeVisible();
  });

  it("classe les scénarios qui comptent, avec leur conséquence (ST-SCN-11)", async () => {
    const user = userEvent.setup();
    stubBanks();
    await renderAppAt("/stress-testing");
    await openLibrary(user, "Scénarios");

    const table = await screen.findByRole("table", { name: "Scénarios classés pour cette banque" });
    expect(table).toHaveTextContent("38 / 100");
    expect(table).toHaveTextContent("reste au-dessus du minimum");
    // Un analyste ne règle ni les scénarios publiés ni les seuils : pas de lien
    expect(
      within(screen.getByRole("main")).queryByRole("link", { name: "Scénarios et seuils" }),
    ).not.toBeInTheDocument();
  });

  it("mène qui gère les scénarios à « Scénarios et seuils », dans la même section (EXT-71)", async () => {
    const user = userEvent.setup();
    stubBanks(
      sessionHandlers(
        fakeAccount({
          roles: ["ADMIN"],
          permissions: ["stress_test:run", "stress_scenario:manage"],
        }),
      ),
    );
    await renderAppAt("/stress-testing");
    await openLibrary(user, "Scénarios");

    // Le lien de la page ; la barre latérale a le sien
    const main = screen.getByRole("main");
    expect(await within(main).findByRole("link", { name: "Scénarios et seuils" })).toHaveAttribute(
      "href",
      "/stress-testing/scenarios-and-thresholds",
    );
  });

  it("n'enregistre un scénario qu'avec un nom et au moins un choc (ST-SCN-01)", async () => {
    const user = userEvent.setup();
    const fetchSpy = stubBanks({
      "POST /api/v1/risk-lab/scenarios": () =>
        jsonResponse(201, { ...SCENARIO, code: "s1", kind: "CUSTOM" }),
    });
    await renderAppAt("/stress-testing");
    await openLibrary(user, "Scénarios");

    const save = await screen.findByRole("button", { name: "Enregistrer le scénario" });
    expect(save).toBeDisabled();

    await user.type(screen.getByLabelText("Nom du scénario"), "Choc maison");
    await user.selectOptions(screen.getByLabelText("Repartir d'un modèle"), "RECESSION");
    expect(save).toBeEnabled();
    await user.click(save);

    await waitFor(() => {
      const call = fetchSpy.mock.calls.find(
        ([url, init]) => url.endsWith("/scenarios") && init?.method === "POST",
      );
      expect(sentJson(call?.[1])).toEqual({
        name: "Choc maison",
        description: "",
        horizon: 3,
        shocks: [{ variable: "GDP_GROWTH", values: [-4, -2, 0] }],
      });
    });
  });

  it("invite à comparer les modèles, puis montre les mesures sur la crise (ST-MDL-07)", async () => {
    const user = userEvent.setup();
    stubBanks();
    await renderAppAt("/stress-testing");
    await openLibrary(user, "Modèles");

    expect(await screen.findByText("Pas encore de comparaison")).toBeInTheDocument();
  });

  it("dit quand aucun modèle ne bat la référence", async () => {
    const user = userEvent.setup();
    stubBanks({
      "GET /api/v1/risk-lab/model-comparisons/latest": () =>
        jsonResponse(200, { comparison: COMPARISON }),
    });
    await renderAppAt("/stress-testing");
    await openLibrary(user, "Modèles");

    const table = await screen.findByRole("table", {
      name: "Mesures des modèles : Variation des créances classées",
    });
    expect(table).toHaveTextContent("2,292");
    expect(screen.getByText(/Aucun modèle ne bat la référence/)).toBeInTheDocument();
  });

  it("propose de réessayer quand le service ne répond pas", async () => {
    stubBanks({
      "GET /api/v1/risk-lab/banks": () =>
        jsonResponse(503, { title: "Indisponible", detail: "risk-lab ne répond pas." }),
    });
    await renderAppAt("/stress-testing");

    expect(await screen.findByText("risk-lab ne répond pas.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Réessayer/ })).toBeInTheDocument();
  });

  it("ne laisse jamais « Banques à tester » vide : il dit pourquoi et propose de réessayer", async () => {
    const user = userEvent.setup();
    let answers = 0;
    stubBanks({
      "GET /api/v1/risk-lab/banks": () => {
        answers += 1;
        return jsonResponse(200, answers === 1 ? [] : [CONVENTIONAL, ISLAMIC, FICTIONAL]);
      },
    });
    await renderAppAt("/stress-testing");
    // La case de la banque le dit ; la recherche des banques s'ouvre dans un tiroir (EXT-214)
    expect(await screen.findByText(/Aucune banque disponible pour l'instant/)).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Changer" }));

    const banks = await screen.findByRole("group", { name: "Banques à tester" });
    expect(within(banks).getByText(/Aucune banque disponible pour l'instant/)).toBeVisible();
    await user.click(within(banks).getByRole("button", { name: "Réessayer" }));

    expect(await within(banks).findAllByRole("button", { pressed: true })).not.toHaveLength(0);
  });
});
