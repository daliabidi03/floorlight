import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import type {
  ClaimModelResponse,
  ClaimProbabilityResponse,
  InsuranceDatasetResponse,
  MarginLineResponse,
  MarginReportResponse,
  PricingModelResponse,
  PricingVariableResponse,
  ProductResponse,
  QuoteResponse,
  ReservingStudyResponse,
  RuinStudyResponse,
  TriangleResponse,
} from "@/shared/lib/api/generated/risk-lab";
import {
  fakeAccount,
  type FakeHandler,
  sentJson,
  sessionHandlers,
  stubPlatform,
} from "@/test/fake-api";
import { readHint } from "@/test/hints";
import { jsonResponse, renderAppAt } from "@/test/render";

const ANALYST = fakeAccount({ roles: ["ANALYST"], permissions: ["actuarial:use"] });
const ROUTE = "/api/v1/risk-lab/actuarial";
const PRODUCT: ProductResponse = {
  id: "p1",
  name: "Auto tiers",
  branch: "MOTOR",
  branchLabel: "Automobile",
  coverages: ["Responsabilité civile", "Bris de glace"],
  deductible: "150.00",
  coverageLimit: "50000.00",
  expenseLoading: "0.2500",
  profitLoading: "0.0500",
  currency: "EUR",
  isArchived: false,
};
const DATASET: InsuranceDatasetResponse = {
  name: "freMTPL2",
  url: "https://www.openml.org/d/41214",
  licence: "CC0 selon OpenML",
  retrievedOn: "2026-10-31",
  currency: "EUR",
  fullPolicyCount: 678013,
  treatments: ["Exposition plafonnée à 1 an."],
  policyCount: 100000,
  exposureYears: 52703,
  claimCount: 4007,
  claimAmount: 7849049,
  claimFrequency: 0.076,
  meanClaimCost: 1958.83,
  purePremium: 148.93,
  costVariation: 3.5,
};

function stubActuarial(handlers: Record<string, FakeHandler> = {}) {
  return stubPlatform({
    ...sessionHandlers(ANALYST),
    [`GET ${ROUTE}/products`]: () => jsonResponse(200, [PRODUCT]),
    [`GET ${ROUTE}/dataset`]: () => jsonResponse(200, DATASET),
    ...handlers,
  });
}

describe("Actuariat : les produits (ACT-00)", () => {
  it("place les contrats de référence après la lecture du tableau des produits", async () => {
    let answerProducts: (response: Response) => void = () => undefined;
    const pendingProducts = new Promise<Response>((resolve) => {
      answerProducts = resolve;
    });
    stubActuarial({ [`GET ${ROUTE}/products`]: () => pendingProducts });
    await renderAppAt("/actuarial");

    expect(await screen.findByRole("region", { name: "Mes produits" })).toBeVisible();
    expect(screen.queryByRole("region", { name: "Contrats de référence" })).toBeNull();

    answerProducts(jsonResponse(200, [PRODUCT]));
    expect(await screen.findByRole("table", { name: "Mes produits d'assurance" })).toBeVisible();
    expect(await screen.findByRole("region", { name: "Contrats de référence" })).toBeVisible();
  });

  it("montre mes produits et leurs conditions, devise comprise", async () => {
    stubActuarial();
    await renderAppAt("/actuarial");

    const table = await screen.findByRole("table", { name: "Mes produits d'assurance" });
    expect(table).toHaveTextContent("Auto tiers");
    expect(table).toHaveTextContent("Bris de glace");
    expect(table).toHaveTextContent(/150,00\sEUR/);
    expect(table).toHaveTextContent(/50\s000,00\sEUR/);
  });

  it("dit d'où viennent les contrats de référence, avec leur licence", async () => {
    stubActuarial();
    await renderAppAt("/actuarial");

    expect(await screen.findByText("Fréquence annuelle")).toBeVisible();
    expect(screen.getByText(/7,6\s%/)).toBeVisible();
    expect(screen.getByRole("link", { name: "freMTPL2" })).toHaveAttribute(
      "href",
      "https://www.openml.org/d/41214",
    );
    expect(screen.getByText(/Licence : CC0/)).toBeVisible();
    expect(screen.getByText("Historique réel")).toBeVisible();
  });

  it("invite à créer un premier produit", async () => {
    stubActuarial({ [`GET ${ROUTE}/products`]: () => jsonResponse(200, []) });
    await renderAppAt("/actuarial");

    expect(await screen.findByText("Aucun produit")).toBeVisible();
  });

  it("crée un produit : montants à deux décimales, chargements en parts du tarif", async () => {
    const user = userEvent.setup();
    let sent: unknown = null;
    stubActuarial({
      [`POST ${ROUTE}/products`]: (init) => {
        sent = sentJson(init);
        return jsonResponse(201, PRODUCT);
      },
    });
    await renderAppAt("/actuarial");

    await user.click(await screen.findByRole("button", { name: "Créer un produit" }));
    const dialog = await screen.findByRole("dialog", { name: "Créer un produit" });
    await user.type(within(dialog).getByLabelText("Nom du produit"), "Auto tiers");
    await user.clear(within(dialog).getByLabelText("Franchise"));
    await user.type(within(dialog).getByLabelText("Franchise"), "150,5");
    await user.click(within(dialog).getByRole("button", { name: "Enregistrer le produit" }));

    await waitFor(() => {
      expect(sent).toMatchObject({
        name: "Auto tiers",
        deductible: "150.50",
        coverageLimit: null,
        expenseLoading: "0.2500",
        profitLoading: "0.0500",
        coverages: ["Responsabilité civile"],
      });
    });
  });

  it("refuse à l'écran des chargements trop hauts et un plafond sous la franchise", async () => {
    const user = userEvent.setup();
    stubActuarial();
    await renderAppAt("/actuarial");

    await user.click(await screen.findByRole("button", { name: "Modifier Auto tiers" }));
    const dialog = await screen.findByRole("dialog", { name: "Modifier Auto tiers" });
    await user.clear(within(dialog).getByLabelText("Chargement de frais (%)"));
    await user.type(within(dialog).getByLabelText("Chargement de frais (%)"), "80");
    await user.clear(within(dialog).getByLabelText("Chargement de bénéfice (%)"));
    await user.type(within(dialog).getByLabelText("Chargement de bénéfice (%)"), "15");
    await user.clear(within(dialog).getByLabelText("Plafond"));
    await user.type(within(dialog).getByLabelText("Plafond"), "100");
    await user.click(within(dialog).getByRole("button", { name: "Enregistrer le produit" }));

    expect(await within(dialog).findByText(/doivent rester sous 90/)).toBeVisible();
    expect(within(dialog).getByText("Le plafond doit dépasser la franchise.")).toBeVisible();
  });

  it("archive un produit", async () => {
    const user = userEvent.setup();
    let sent: unknown = null;
    stubActuarial({
      [`PUT ${ROUTE}/products/p1/status`]: (init) => {
        sent = sentJson(init);
        return jsonResponse(200, { ...PRODUCT, isArchived: true });
      },
    });
    await renderAppAt("/actuarial");

    await user.click(await screen.findByRole("button", { name: "Archiver Auto tiers" }));

    await waitFor(() => {
      expect(sent).toEqual({ isArchived: true });
    });
  });

  it("propose de réessayer quand le service ne répond pas", async () => {
    stubActuarial({
      [`GET ${ROUTE}/products`]: () => jsonResponse(503, { detail: "Indisponible." }),
    });
    await renderAppAt("/actuarial");

    expect(await screen.findByRole("button", { name: /Réessayer/ })).toBeVisible();
  });
});

const MODEL: PricingModelResponse = {
  id: "m1",
  name: "Tarif GLM",
  algorithm: "GLM",
  algorithmLabel: "GLM : Poisson pour la fréquence, Gamma pour le coût",
  variables: [{ value: "bonus_malus", label: "Bonus-malus" }],
  measures: {
    premiumDeviance: 33.6,
    frequencyDeviance: 0.454,
    costDeviance: 1.5,
    gini: 0.313,
    predictedToObserved: 1.05,
    exposureShares: [0, 0.5, 1],
    claimShares: [0, 0.3, 1],
  },
  reference: {
    premiumDeviance: 34.1,
    frequencyDeviance: 0.472,
    costDeviance: 1.4,
    gini: 0,
    predictedToObserved: 1.09,
    exposureShares: [0, 0.5, 1],
    claimShares: [0, 0.5, 1],
  },
  importance: [{ code: "bonus_malus", label: "Bonus-malus", weight: 40 }],
  spread: 0.27,
  trainRows: 80000,
  testRows: 20000,
  seed: 20261106,
  mlflowRunId: "run-1",
  createdAt: "2026-11-06T10:00:00Z",
  method: "Appris sur 80 % des contrats.",
};
const VARIABLES: PricingVariableResponse[] = [
  { code: "driver_age", label: "Âge du conducteur", minimum: 18, maximum: 100, options: [] },
  {
    code: "region",
    label: "Région",
    minimum: null,
    maximum: null,
    options: [{ value: "R24", label: "Centre" }],
  },
];
const QUOTE: QuoteResponse = {
  modelId: "m1",
  modelName: "Tarif GLM",
  modelCreatedAt: "2026-11-06T10:00:00Z",
  productName: "Auto tiers",
  currency: "EUR",
  frequency: 0.08,
  meanCost: 1900,
  modelPremium: 152,
  coverageShare: 0.9,
  purePremium: "136.80",
  commercialPremium: "195.43",
  lowPremium: "142.66",
  highPremium: "248.19",
  expenseLoading: "0.2500",
  profitLoading: "0.0500",
  disclaimer: "Simulation éducative — pas un conseil en investissement.",
  explanation: {
    sentence: "La prime pure est 12,00 EUR au-dessus de la moyenne du portefeuille.",
    method: "Valeur de Shapley exacte.",
    baseValue: 140,
    output: 152,
    contributions: [
      { code: "bonus_malus", label: "Bonus-malus", valueText: "60", contribution: 12 },
    ],
    importance: [{ code: "bonus_malus", label: "Bonus-malus", weight: 40 }],
    checkWeights: [{ code: "bonus_malus", label: "Bonus-malus", weight: 30 }],
  },
};

function stubPricing(handlers: Record<string, FakeHandler> = {}) {
  return stubActuarial({
    [`GET ${ROUTE}/pricing-variables`]: () => jsonResponse(200, VARIABLES),
    [`GET ${ROUTE}/pricing-models`]: () => jsonResponse(200, [MODEL]),
    [`GET ${ROUTE}/claim-models`]: () => jsonResponse(200, []),
    ...handlers,
  });
}

describe("Actuariat : la tarification (ACT-01)", () => {
  it("invite à entraîner un premier tarif", async () => {
    const user = userEvent.setup();
    stubPricing({ [`GET ${ROUTE}/pricing-models`]: () => jsonResponse(200, []) });
    await renderAppAt("/actuarial");
    await user.click(await screen.findByRole("tab", { name: "Tarification" }));

    expect(await screen.findByText("Aucun tarif")).toBeVisible();
    expect(screen.getByRole("button", { name: "Entraîner le tarif" })).toBeDisabled();
  });

  it("envoie le nom, l'algorithme et les variables gardées", async () => {
    const user = userEvent.setup();
    let sent: unknown = null;
    stubPricing({
      [`POST ${ROUTE}/pricing-models`]: (init) => {
        sent = sentJson(init);
        return jsonResponse(400, { detail: "Refusé pour le test." });
      },
    });
    await renderAppAt("/actuarial");
    await user.click(await screen.findByRole("tab", { name: "Tarification" }));

    await user.type(await screen.findByLabelText("Nom du tarif"), "Mon tarif");
    await user.click(screen.getByRole("button", { name: "Région" }));
    await user.click(screen.getByRole("button", { name: "Entraîner le tarif" }));

    await waitFor(() => {
      expect(sent).toEqual({ name: "Mon tarif", algorithm: "GLM", variables: ["driver_age"] });
    });
    expect(await screen.findByText("Refusé pour le test.")).toBeVisible();
  });

  it("compare les tarifs à la prime unique, et dit quand le coût seul fait moins bien", async () => {
    const user = userEvent.setup();
    stubPricing();
    await renderAppAt("/actuarial");
    await user.click(await screen.findByRole("tab", { name: "Tarification" }));

    const table = await screen.findByRole("table", { name: "Comparaison des tarifs" });
    expect(table).toHaveTextContent("33,600");
    expect(within(table).getByRole("row", { name: /Prime unique/ })).toHaveTextContent("34,100");
    expect(table).toHaveTextContent("0,313");
    expect(table).toHaveTextContent(/± 27,0\s%/);
    expect(screen.getByText(/Tarif GLM bat la prime unique/)).toBeVisible();
    expect(screen.getByText(/Trop peu de sinistres pour autant de paramètres/)).toBeVisible();
    expect(screen.getByRole("group", { name: /courbe de Lorenz/ })).toBeVisible();
  });

  it("calcule une prime : du coût attendu au prix, avec l'incertitude et le pourquoi", async () => {
    const user = userEvent.setup();
    let sent: unknown = null;
    stubPricing({
      [`POST ${ROUTE}/pricing-models/m1/quotes`]: (init) => {
        sent = sentJson(init);
        return jsonResponse(200, QUOTE);
      },
    });
    await renderAppAt("/actuarial");
    await user.click(await screen.findByRole("tab", { name: "Tarification" }));
    await user.click(await screen.findByRole("button", { name: "Calculer la prime" }));

    expect(
      await screen.findByRole("heading", { name: /Prime commerciale : 195,43\sEUR par an/ }),
    ).toBeVisible();
    expect(screen.getByText(/De 142,66\sEUR à 248,19\sEUR/)).toBeVisible();
    expect(screen.getByText(/Simulation éducative/)).toBeVisible();
    expect(screen.getByText(/12,00 EUR au-dessus de la moyenne/)).toBeVisible();
    expect(sent).toMatchObject({ productId: "p1", contract: { driverAge: 40, region: "R24" } });
  });

  it("empêche un âge hors des bornes", async () => {
    const user = userEvent.setup();
    stubPricing();
    await renderAppAt("/actuarial");
    await user.click(await screen.findByRole("tab", { name: "Tarification" }));

    const age = await screen.findByRole("textbox", { name: /Âge du conducteur/ });
    await user.clear(age);
    await user.type(age, "12");

    expect(screen.getByRole("button", { name: "Calculer la prime" })).toBeDisabled();
  });

  it("explique pourquoi le calculateur manque quand tous les produits sont archivés", async () => {
    const user = userEvent.setup();
    stubPricing({
      [`GET ${ROUTE}/products`]: () => jsonResponse(200, [{ ...PRODUCT, isArchived: true }]),
    });
    await renderAppAt("/actuarial");
    await user.click(await screen.findByRole("tab", { name: "Tarification" }));

    expect(await screen.findByText("Aucun produit à tarifer")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Calculer la prime" })).not.toBeInTheDocument();
  });

  it("dit pourquoi une prime est refusée", async () => {
    const user = userEvent.setup();
    stubPricing({
      [`POST ${ROUTE}/pricing-models/m1/quotes`]: () =>
        jsonResponse(400, { detail: "Ce tarif est appris sur des contrats automobiles." }),
    });
    await renderAppAt("/actuarial");
    await user.click(await screen.findByRole("tab", { name: "Tarification" }));
    await user.click(await screen.findByRole("button", { name: "Calculer la prime" }));

    expect(await screen.findByText(/appris sur des contrats automobiles/)).toBeVisible();
  });
});

const LINE: MarginLineResponse = {
  exposure: 10500,
  premiums: 2000000,
  expectedClaims: 1400000,
  observedClaims: 1500000,
  margin: 600000,
  lossRatio: 0.7,
  observedRatio: 0.75,
};
const REPORT: MarginReportResponse = {
  productName: "Auto tiers",
  modelName: "Tarif GLM",
  currency: "EUR",
  segmentLabel: "Zone",
  currentDeductible: 150,
  current: LINE,
  simulated: { ...LINE, premiums: 2200000, margin: 800000, lossRatio: 0.636 },
  segments: [
    {
      value: "F",
      label: "F, la plus urbaine",
      current: { ...LINE, observedRatio: 0.92 },
      simulated: LINE,
    },
    {
      value: "A",
      label: "A, la plus rurale",
      current: { ...LINE, observedRatio: 0.55 },
      simulated: LINE,
    },
  ],
  method: "Sur les 20 000 contrats mis de côté.",
};

describe("Actuariat : les marges (ACT-02)", () => {
  it("demande un tarif et un produit avant de mesurer", async () => {
    const user = userEvent.setup();
    stubPricing({ [`GET ${ROUTE}/pricing-models`]: () => jsonResponse(200, []) });
    await renderAppAt("/actuarial");
    await user.click(await screen.findByRole("tab", { name: "Marges" }));

    expect(await screen.findByText("Il faut un tarif et un produit")).toBeVisible();
  });

  it("montre la marge, la simulation, et le segment le plus lourd", async () => {
    const user = userEvent.setup();
    stubPricing({ [`GET ${ROUTE}/margins`]: () => jsonResponse(200, REPORT) });
    await renderAppAt("/actuarial");
    await user.click(await screen.findByRole("tab", { name: "Marges" }));

    expect(await screen.findByText("Aujourd'hui")).toBeVisible();
    expect(screen.getByText("Simulation", { selector: "h3" })).toBeVisible();
    expect(await screen.findByText(/fait passer la marge de/)).toBeVisible();
    expect(screen.getByText(/F, la plus urbaine, à 92,0\s%/)).toBeVisible();
    expect(screen.getByText(/Le tarif prévoit 70,0\s% de sinistres/)).toBeVisible();
    expect(screen.getAllByText("Simulé").length).toBeGreaterThan(0);
  });

  it("demande la marge du produit, et sa propre franchise au départ", async () => {
    const user = userEvent.setup();
    const asked: URL[] = [];
    stubPricing({
      [`GET ${ROUTE}/margins`]: (_init, url) => {
        asked.push(url);
        return jsonResponse(200, REPORT);
      },
    });
    await renderAppAt("/actuarial");
    await user.click(await screen.findByRole("tab", { name: "Marges" }));

    await screen.findByText("Aujourd'hui");
    expect(asked[0]?.searchParams.get("deductible")).toBe("150");
    expect(asked[0]?.searchParams.get("segment")).toBe("AREA");
  });
});

const CLAIM_MODEL: ClaimModelResponse = {
  id: "c1",
  name: "Sinistres logistique",
  algorithm: "LOGISTIC",
  algorithmLabel: "Régression logistique",
  variables: [{ value: "bonus_malus", label: "Bonus-malus" }],
  measures: {
    auc: 0.678,
    brier: 0.036,
    logLoss: 0.15,
    claimRate: 0.038,
    predicted: [0.01, 0.1],
    observed: [0.012, 0.09],
  },
  reference: {
    auc: 0.5,
    brier: 0.037,
    logLoss: 0.16,
    claimRate: 0.038,
    predicted: [0.04, 0.04],
    observed: [0.03, 0.05],
  },
  importance: [{ code: "bonus_malus", label: "Bonus-malus", weight: 0.02 }],
  spread: 0.1,
  trainRows: 80000,
  testRows: 20000,
  seed: 20261106,
  mlflowRunId: "run-2",
  createdAt: "2026-11-06T10:00:00Z",
  method: "Appris sur 80 % des contrats.",
};
const PROBABILITY: ClaimProbabilityResponse = {
  modelId: "c1",
  modelName: "Sinistres logistique",
  modelCreatedAt: "2026-11-06T10:00:00Z",
  probability: 0.098,
  low: 0.088,
  high: 0.108,
  disclaimer: "Simulation éducative — pas un conseil en investissement.",
  explanation: {
    sentence: "Ce contrat est 2,2 points au-dessus de la moyenne.",
    method: "Valeur de Shapley exacte",
    baseValue: 0.076,
    output: 0.098,
    contributions: [
      { code: "bonus_malus", label: "Bonus-malus", valueText: "60", contribution: 0.022 },
    ],
    importance: [{ code: "bonus_malus", label: "Bonus-malus", weight: 0.02 }],
    checkWeights: [{ code: "bonus_malus", label: "Bonus-malus", weight: 0.1 }],
  },
};

describe("Actuariat : la sinistralité (ACT-03)", () => {
  it("invite à entraîner un premier modèle", async () => {
    const user = userEvent.setup();
    stubPricing({ [`GET ${ROUTE}/claim-models`]: () => jsonResponse(200, []) });
    await renderAppAt("/actuarial");
    await user.click(await screen.findByRole("tab", { name: "Sinistralité" }));

    expect(await screen.findByText("Aucun modèle")).toBeVisible();
  });

  it("compare à une probabilité unique, et montre la calibration", async () => {
    const user = userEvent.setup();
    stubPricing({ [`GET ${ROUTE}/claim-models`]: () => jsonResponse(200, [CLAIM_MODEL]) });
    await renderAppAt("/actuarial");
    await user.click(await screen.findByRole("tab", { name: "Sinistralité" }));

    const table = await screen.findByRole("table", {
      name: "Comparaison des modèles de sinistralité",
    });
    expect(table).toHaveTextContent("0,678");
    expect(within(table).getByRole("row", { name: /Probabilité unique/ })).toHaveTextContent(
      "0,500",
    );
    expect(screen.getByText(/bat la probabilité unique/)).toBeVisible();
    expect(screen.getByRole("group", { name: /probabilité annoncée/ })).toBeVisible();
  });

  it("donne la probabilité d'un contrat, son intervalle et son explication", async () => {
    const user = userEvent.setup();
    stubPricing({
      [`GET ${ROUTE}/claim-models`]: () => jsonResponse(200, [CLAIM_MODEL]),
      [`POST ${ROUTE}/claim-models/c1/probabilities`]: () => jsonResponse(200, PROBABILITY),
    });
    await renderAppAt("/actuarial");
    await user.click(await screen.findByRole("tab", { name: "Sinistralité" }));
    await user.click(await screen.findByRole("button", { name: "Calculer la probabilité" }));

    expect(
      await screen.findByRole("heading", { name: /au moins un sinistre en un an : 9,8\s%/ }),
    ).toBeVisible();
    expect(screen.getByText(/De 8,8\s%\sà 10,8\s%/)).toBeVisible();
    expect(screen.getByText(/Simulation éducative/)).toBeVisible();
    expect(screen.getByText("Ce contrat est 2,2 points au-dessus de la moyenne.")).toBeVisible();
    expect(screen.getAllByText(/\+2,2\spts/).length).toBeGreaterThan(0);
  });
});

const TRIANGLES: TriangleResponse[] = [
  {
    code: "RAA",
    name: "Responsabilité civile américaine",
    description: "Sinistres cumulés déclarés.",
    source: "Reinsurance Association of America.",
    isSynthetic: false,
  },
];
const STUDY: ReservingStudyResponse = {
  id: "s1",
  createdAt: "2026-11-06T10:00:00Z",
  triangleCode: "RAA",
  triangleName: "Responsabilité civile américaine",
  description: "Sinistres cumulés déclarés.",
  source: "Reinsurance Association of America.",
  isSynthetic: false,
  origins: ["1981", "1982"],
  ages: [12, 24],
  values: [
    [5012, 8269],
    [106, null],
  ],
  factors: [1.65],
  cumulativeFactors: [1.65, 1],
  aPriori: 21000,
  isAPrioriGiven: false,
  lines: [
    {
      origin: "1981",
      latest: 8269,
      ultimate: 8269,
      reserve: 0,
      mackError: 0,
      fergusonReserve: 0,
      boostedReserve: 0,
    },
    {
      origin: "1982",
      latest: 106,
      ultimate: 175,
      reserve: 69,
      mackError: 12,
      fergusonReserve: 80,
      boostedReserve: 90,
    },
  ],
  totalReserve: 52135,
  totalMackError: 26881,
  totalFerguson: 57241,
  totalBoosted: 105345,
  actualDiagonal: 15059,
  ladderDiagonal: 22360,
  fergusonDiagonal: 20897,
  boostedDiagonal: 27253,
  method: "Chain-Ladder complète le triangle.",
};
const RUIN: RuinStudyResponse = {
  id: "r1",
  createdAt: "2026-11-06T10:00:00Z",
  productName: "Auto tiers",
  currency: "EUR",
  assumptions: {
    contracts: 2000,
    frequency: 0.076,
    meanCost: 1958,
    costVariation: 3.5,
    deductible: 150,
    limit: 50000,
    premium: 212,
    expenseLoading: 0.25,
    capital: 200000,
    years: 3,
    simulations: 5000,
  },
  result: {
    ruinProbability: 0.0124,
    ruinLow: 0.0098,
    ruinHigh: 0.0156,
    meanClaims: 240000,
    expectedClaims: 238000,
    claimsDeviation: 40000,
    claimsTail: 400000,
    netPremium: 318000,
    histogram: [
      { low: 100000, high: 200000, share: 0.3 },
      { low: 200000, high: 300000, share: 0.7 },
    ],
    surplus: [{ year: 1, low: 150000, median: 270000, high: 320000 }],
  },
  seed: 20261106,
  method: "Nombre de sinistres selon une loi de Poisson.",
};

describe("Actuariat : le provisionnement (ACT-04)", () => {
  function stubReserving(handlers: Record<string, FakeHandler> = {}) {
    return stubPricing({
      [`GET ${ROUTE}/triangles`]: () => jsonResponse(200, TRIANGLES),
      [`GET ${ROUTE}/reserving-studies`]: () => jsonResponse(200, [STUDY]),
      ...handlers,
    });
  }

  it("invite à calculer une première provision", async () => {
    const user = userEvent.setup();
    stubReserving({ [`GET ${ROUTE}/reserving-studies`]: () => jsonResponse(200, []) });
    await renderAppAt("/actuarial");
    await user.click(await screen.findByRole("tab", { name: "Provisions" }));

    expect(await screen.findByText("Aucune étude")).toBeVisible();
  });

  it("montre le triangle, les méthodes et leur source", async () => {
    const user = userEvent.setup();
    stubReserving();
    await renderAppAt("/actuarial");
    await user.click(await screen.findByRole("tab", { name: "Provisions" }));

    expect(await screen.findByRole("table", { name: /Sinistres cumulés/ })).toHaveTextContent(
      /8\s269/,
    );
    expect(
      screen.getByRole("table", { name: "Provision par année de survenance" }),
    ).toHaveTextContent("1982");
    expect(screen.getByText(/Chain-Ladder provisionne 52\s135, à 26\s881 près/)).toBeVisible();
    expect(screen.getByText("Historique réel")).toBeVisible();
    expect(screen.getAllByText(/Reinsurance Association of America/).length).toBeGreaterThan(0);
  });

  it("classe les méthodes selon la dernière diagonale cachée", async () => {
    const user = userEvent.setup();
    stubReserving();
    await renderAppAt("/actuarial");
    await user.click(await screen.findByRole("tab", { name: "Provisions" }));

    const table = await screen.findByRole("table", {
      name: "Rétro-test sur la dernière diagonale",
    });
    const [, closest] = within(table).getAllByRole("row");
    expect(closest).toHaveTextContent("Bornhuetter-Ferguson");
    expect(closest).toHaveTextContent(/\+38,8\s%/);
    const takeaway = screen.getByText(/Chain-Ladder provisionne/).closest("p");
    expect(takeaway).not.toBeNull();
    expect(await readHint(user, takeaway as HTMLElement, "À retenir")).toContain(
      "Bornhuetter-Ferguson tombe le plus près",
    );
  });

  it("étiquette un triangle synthétique", async () => {
    const user = userEvent.setup();
    stubReserving({
      [`GET ${ROUTE}/reserving-studies`]: () =>
        jsonResponse(200, [{ ...STUDY, isSynthetic: true, triangleCode: "SYNTHETIC" }]),
    });
    await renderAppAt("/actuarial");
    await user.click(await screen.findByRole("tab", { name: "Provisions" }));

    expect(await screen.findByText("Synthétique")).toBeVisible();
  });

  it("envoie le triangle et l'a priori, et refuse un a priori négatif", async () => {
    const user = userEvent.setup();
    let sent: unknown = null;
    stubReserving({
      [`POST ${ROUTE}/reserving-studies`]: (init) => {
        sent = sentJson(init);
        return jsonResponse(400, { detail: "Refusé pour le test." });
      },
    });
    await renderAppAt("/actuarial");
    await user.click(await screen.findByRole("tab", { name: "Provisions" }));

    const field = await screen.findByLabelText("A priori par année");
    await user.type(field, "-5");
    expect(screen.getByRole("button", { name: "Calculer la provision" })).toBeDisabled();
    await user.clear(field);
    await user.type(field, "21000,5");
    await user.click(screen.getByRole("button", { name: "Calculer la provision" }));

    await waitFor(() => {
      expect(sent).toEqual({ triangleCode: "RAA", aPriori: 21000.5 });
    });
  });
});

describe("Actuariat : la ruine (ACT-00)", () => {
  function stubRuin(handlers: Record<string, FakeHandler> = {}) {
    return stubPricing({
      [`GET ${ROUTE}/ruin-simulations`]: () => jsonResponse(200, [RUIN]),
      ...handlers,
    });
  }

  it("part des chiffres des contrats de référence, et les envoie", async () => {
    const user = userEvent.setup();
    let sent: unknown = null;
    stubRuin({
      [`POST ${ROUTE}/ruin-simulations`]: (init) => {
        sent = sentJson(init);
        return jsonResponse(400, { detail: "Refusé pour le test." });
      },
    });
    await renderAppAt("/actuarial");
    await user.click(await screen.findByRole("tab", { name: "Risques" }));

    expect(await screen.findByLabelText("Fréquence annuelle")).toHaveValue("0,076");
    await user.click(screen.getByRole("button", { name: "Lancer la simulation" }));

    await waitFor(() => {
      expect(sent).toMatchObject({
        productId: "p1",
        contracts: 2000,
        frequency: 0.076,
        meanCost: 1958.83,
        costVariation: 3.5,
        years: 3,
      });
    });
  });

  it("montre la ruine et son intervalle, étiquetés comme une simulation", async () => {
    const user = userEvent.setup();
    stubRuin();
    await renderAppAt("/actuarial");
    await user.click(await screen.findByRole("tab", { name: "Risques" }));

    expect(
      await screen.findByRole("heading", { name: /Probabilité de ruine : 1,24\s%/ }),
    ).toBeVisible();
    expect(screen.getByText(/Entre 0,98\s%\set 1,56\s%\sà 95\s%/)).toBeVisible();
    expect(screen.getAllByText("Simulé").length).toBeGreaterThan(0);
    expect(screen.getByText(/dépassent les sinistres attendus/)).toBeVisible();
  });

  it("dit quand les primes ne couvrent pas les sinistres", async () => {
    const user = userEvent.setup();
    stubRuin({
      [`GET ${ROUTE}/ruin-simulations`]: () =>
        jsonResponse(200, [
          { ...RUIN, result: { ...RUIN.result, netPremium: 100000, ruinProbability: 0.9 } },
        ]),
    });
    await renderAppAt("/actuarial");
    await user.click(await screen.findByRole("tab", { name: "Risques" }));

    expect(await screen.findByText(/le capital s'use/)).toBeVisible();
  });

  it("demande un produit actif avant de simuler", async () => {
    const user = userEvent.setup();
    stubRuin({ [`GET ${ROUTE}/products`]: () => jsonResponse(200, []) });
    await renderAppAt("/actuarial");
    await user.click(await screen.findByRole("tab", { name: "Risques" }));

    expect(await screen.findByText("Aucun produit actif")).toBeVisible();
  });
});

describe("Actuariat : de la donnée à la ruine, pas à pas (EXT-142)", () => {
  it("montre chaque étape avec sa formule, son chiffre et sa source", async () => {
    const user = userEvent.setup();
    stubActuarial({
      "GET /api/v1/risk-lab/actuarial/guided-path": () =>
        jsonResponse(200, {
          steps: [
            {
              title: "Les données",
              formula: "exposition = années de couverture",
              example: "100 000 contrats",
              explanation: "Un vrai portefeuille d'assureur.",
              source: "freMTPL2",
            },
            {
              title: "Le modèle",
              formula: "prime pure = fréquence x coût moyen",
              example: "7,60 % x 1 959 EUR = 148,93 EUR",
              explanation: "Le coût moyen attendu d'un contrat.",
              source: "F-ACT-01",
            },
          ],
        }),
    });
    await renderAppAt("/actuarial");

    // Une barre d'étapes repliée (EXT-243, A.2 n° 3) : ses étapes nommées, le parcours se déplie
    const bar = await screen.findByRole("region", { name: "Le calcul, étape par étape" });
    expect(await within(bar).findByRole("list", { name: "Étapes du calcul" })).toHaveTextContent(
      "Le modèle",
    );
    await user.click(within(bar).getByRole("button", { name: "Voir le parcours" }));
    const card = within(bar).getByRole("region", { name: "Parcours guidé" });
    expect(within(card).getByText("Les données")).toBeVisible();
    expect(within(card).getByText("Source : freMTPL2")).toBeVisible();
    await user.click(within(card).getByRole("button", { name: /Étape suivante/ }));
    expect(within(card).getByText("7,60 % x 1 959 EUR = 148,93 EUR")).toBeVisible();
    expect(within(card).getByRole("button", { name: /Étape suivante/ })).toBeDisabled();
  });
});
