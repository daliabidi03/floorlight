import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import type {
  InsuranceDatasetResponse,
  PricingModelResponse,
  PricingVariableResponse,
  ProductResponse,
  QuoteResponse,
} from "@/shared/lib/api/generated/risk-lab";
import {
  fakeAccount,
  type FakeHandler,
  sentJson,
  sessionHandlers,
  stubPlatform,
} from "@/test/fake-api";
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

    expect(await screen.findByText("Aucun produit actif")).toBeVisible();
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
