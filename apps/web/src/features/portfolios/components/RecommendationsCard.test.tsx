import { screen, within } from "@testing-library/react";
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
import { fakeAiJob, fakeRecommendation } from "@/test/fake-ai";
import { marketHandlers } from "@/test/fake-market";
import { fakePortfolio } from "@/test/fake-portfolios";
import { jsonResponse, renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });
const PORTFOLIO = fakePortfolio();
const ROUTE = `/api/v1/portfolios/${PORTFOLIO.id}`;
const RECOMMENDATIONS = "GET /api/v1/ai/portfolio-recommendations";

async function show(
  handlers: Record<string, FakeHandler>,
  account: ReturnType<typeof fakeAccount> = TRADER,
) {
  stubPlatform({
    ...sessionHandlers(account),
    ...marketHandlers(),
    [`GET ${ROUTE}`]: () => jsonResponse(200, PORTFOLIO),
    [`GET ${ROUTE}/transactions`]: () => jsonResponse(200, []),
    [`GET ${ROUTE}/positions`]: () => jsonResponse(200, []),
    "GET /api/v1/protections": () => jsonResponse(200, []),
    ...handlers,
  });
  await renderAppAt(`/portfolios/${PORTFOLIO.id}`);
}

const LATEST = {
  [RECOMMENDATIONS]: () => jsonResponse(200, { recommendation: fakeRecommendation() }),
};

describe("recommandations de portefeuille (IA-PRD-02)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("montre le gain attendu, les parts proposées et la raison de chaque changement", async () => {
    await show(LATEST);

    const card = await screen.findByRole("region", { name: "Recommandations" });
    expect(
      await within(card).findByText(/le risque annuel passe de 18,0\s%\sà 11,0\s%/),
    ).toBeInTheDocument();
    const table = within(card).getByRole("table", {
      name: "Répartition proposée : Parité de risque",
    });
    expect(table).toHaveTextContent("sa part monte à 72 %");
    expect(card).toHaveTextContent("ne bat pas sa référence");
    expect(within(card).getByRole("note")).toHaveTextContent("Simulation éducative");
  });

  it("passe d'une méthode à l'autre", async () => {
    const user = userEvent.setup();
    await show(LATEST);

    const card = await screen.findByRole("region", { name: "Recommandations" });
    const method = await within(card).findByRole("radio", {
      name: "Markowitz, rendements du modèle",
    });
    await user.click(method);

    expect(
      within(card).getByRole("table", {
        name: "Répartition proposée : Markowitz, rendements du modèle",
      }),
    ).toHaveTextContent("40,0");
    expect(card).toHaveTextContent(/le rendement annuel attendu de 6,0\s%\sà 7,0\s%/);
  });

  it("compare la méthode à la répartition actuelle sur les séances passées", async () => {
    await show(LATEST);

    const card = await screen.findByRole("region", { name: "Recommandations" });
    const past = await within(card).findByRole("table", {
      name: "Résultat de chaque méthode sur les séances passées",
    });
    expect(past).toHaveTextContent("Répartition actuelle");
    expect(card).toHaveTextContent("Markowitz n'y figure pas");
  });

  it("explique l'absence de proposition et lance le calcul de ce portefeuille", async () => {
    const user = userEvent.setup();
    const sent: unknown[] = [];
    await show({
      [RECOMMENDATIONS]: () => jsonResponse(200, { recommendation: null }),
      "POST /api/v1/ai/portfolio-recommendations": (init) => {
        sent.push(sentJson(init));
        return jsonResponse(202, fakeAiJob({ status: "QUEUED" }));
      },
      [`GET /api/v1/ai/jobs/${fakeAiJob().jobId}`]: () =>
        jsonResponse(200, fakeAiJob({ status: "RUNNING", progress: 50 })),
    });

    const card = await screen.findByRole("region", { name: "Recommandations" });
    expect(await within(card).findByText("Pas encore de proposition")).toBeInTheDocument();
    await user.click(within(card).getByRole("button", { name: "Proposer un rééquilibrage" }));

    expect(
      await within(card).findByRole("progressbar", { name: "Proposition de rééquilibrage" }),
    ).toBeInTheDocument();
    expect(sent).toEqual([{ portfolioId: PORTFOLIO.id }]);
  });

  it("montre l'erreur de lecture et le refus d'une demande", async () => {
    const user = userEvent.setup();
    await show({
      [RECOMMENDATIONS]: () =>
        jsonResponse(503, { title: "Indisponible", status: 503, detail: "Service absent." }),
      "POST /api/v1/ai/portfolio-recommendations": () =>
        jsonResponse(404, { title: "Introuvable", status: 404, detail: "Portefeuille absent." }),
    });

    const card = await screen.findByRole("region", { name: "Recommandations" });
    expect(await within(card).findByText("Service absent.")).toBeInTheDocument();
    await user.click(within(card).getByRole("button", { name: "Proposer un rééquilibrage" }));
    expect(await within(card).findByText("Portefeuille absent.")).toBeInTheDocument();
  });

  it("n'apparaît pas sans le droit d'utiliser l'IA", async () => {
    const withoutAi = fakeAccount({
      roles: ["TRADER"],
      permissions: TRADER_PERMISSIONS.filter((permission) => permission !== "ai:use"),
    });
    await show({}, withoutAi);

    await screen.findByRole("heading", { name: "Alertes de risque" });
    expect(screen.queryByRole("region", { name: "Recommandations" })).not.toBeInTheDocument();
  });

  it("n'envoie rien avant la confirmation, puis montre le résultat de chaque ordre", async () => {
    const user = userEvent.setup();
    const applied: unknown[] = [];
    const recommendation = fakeRecommendation({ portfolioId: PORTFOLIO.id });
    await show({
      [RECOMMENDATIONS]: () => jsonResponse(200, { recommendation }),
      [`POST ${ROUTE}/rebalance-previews`]: () =>
        jsonResponse(200, {
          orders: [
            { symbol: "WILD", side: "SELL", quantity: "20" },
            { symbol: "CALM", side: "BUY", quantity: "40" },
          ],
        }),
      [`POST ${ROUTE}/rebalances`]: (init) => {
        applied.push(sentJson(init));
        return jsonResponse(201, {
          results: [
            { symbol: "WILD", side: "SELL", quantity: "20", status: "FILLED", problem: null },
            {
              symbol: "CALM",
              side: "BUY",
              quantity: "40",
              status: null,
              problem: "Liquidités insuffisantes.",
            },
          ],
        });
      },
    });

    const card = await screen.findByRole("region", { name: "Recommandations" });
    await user.click(
      await within(card).findByRole("button", { name: "Appliquer cette proposition" }),
    );

    const dialog = await screen.findByRole("dialog", { name: "Appliquer : Parité de risque" });
    const orders = await within(dialog).findByRole("list", { name: "Ordres à passer" });
    expect(orders).toHaveTextContent("Vente de 20 WILD");
    expect(applied).toEqual([]);

    await user.click(within(dialog).getByRole("button", { name: "Confirmer les 2 ordres" }));

    const results = await within(dialog).findByRole("list", { name: "Résultat des ordres" });
    expect(results).toHaveTextContent("Exécuté");
    expect(results).toHaveTextContent("Refusé : Liquidités insuffisantes.");
    expect(applied).toEqual([{ targets: [{ symbol: "CALM", weight: 0.72 }] }]);
    expect(within(dialog).queryByRole("button", { name: /Confirmer/ })).not.toBeInTheDocument();
  });

  it("dit qu'une proposition périmée doit être refaite, sans bouton de confirmation", async () => {
    const user = userEvent.setup();
    await show({
      [RECOMMENDATIONS]: () =>
        jsonResponse(200, {
          recommendation: fakeRecommendation({ portfolioId: PORTFOLIO.id }),
        }),
      [`POST ${ROUTE}/rebalance-previews`]: () =>
        jsonResponse(422, {
          title: "Refusé",
          status: 422,
          detail: "Le portefeuille a changé depuis cette proposition.",
        }),
    });

    const card = await screen.findByRole("region", { name: "Recommandations" });
    await user.click(
      await within(card).findByRole("button", { name: "Appliquer cette proposition" }),
    );

    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByText(/a changé depuis/)).toBeInTheDocument();
    expect(within(dialog).queryByRole("button", { name: /Confirmer/ })).not.toBeInTheDocument();
  });

  it("dit quand aucun ordre n'est nécessaire", async () => {
    const user = userEvent.setup();
    await show({
      [RECOMMENDATIONS]: () =>
        jsonResponse(200, {
          recommendation: fakeRecommendation({ portfolioId: PORTFOLIO.id }),
        }),
      [`POST ${ROUTE}/rebalance-previews`]: () => jsonResponse(200, { orders: [] }),
    });

    const card = await screen.findByRole("region", { name: "Recommandations" });
    await user.click(
      await within(card).findByRole("button", { name: "Appliquer cette proposition" }),
    );

    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByText(/aucun ordre à passer/)).toBeInTheDocument();
  });

  it("signale des données synthétiques et l'absence de modèle de rendement", async () => {
    await show({
      [RECOMMENDATIONS]: () =>
        jsonResponse(200, {
          recommendation: fakeRecommendation({
            hasSyntheticDays: true,
            returnModelVersion: null,
            returnModelBeatsBaseline: null,
            pastResults: [],
            pastSessions: 0,
          }),
        }),
    });

    const card = await screen.findByRole("region", { name: "Recommandations" });
    expect(await within(card).findByText("Synthétique")).toBeInTheDocument();
    expect(card).toHaveTextContent("Markowitz n'est pas proposé");
    expect(
      within(card).queryByRole("table", {
        name: "Résultat de chaque méthode sur les séances passées",
      }),
    ).not.toBeInTheDocument();
  });
});
