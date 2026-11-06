import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import type {
  InsuranceDatasetResponse,
  ProductResponse,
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
