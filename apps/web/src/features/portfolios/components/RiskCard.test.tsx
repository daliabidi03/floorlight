import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  fakeAccount,
  type FakeHandler,
  sessionHandlers,
  stubPlatform,
  TRADER_PERMISSIONS,
} from "@/test/fake-api";
import { marketHandlers } from "@/test/fake-market";
import { fakePortfolio, fakePosition, fakeRisk } from "@/test/fake-portfolios";
import { jsonResponse, renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });
const PORTFOLIO = fakePortfolio();
const ROUTE = `/api/v1/portfolios/${PORTFOLIO.id}`;

function normalizeSpaces(text: string | null): string {
  return (text ?? "").replace(/[\u00a0\u202f]/g, " ").replace(/\u2212/g, "-");
}

async function showPortfolioWithRisk(risk: FakeHandler) {
  stubPlatform({
    ...sessionHandlers(TRADER),
    ...marketHandlers(),
    [`GET ${ROUTE}`]: () => jsonResponse(200, PORTFOLIO),
    [`GET ${ROUTE}/transactions`]: () => jsonResponse(200, []),
    [`GET ${ROUTE}/positions`]: () => jsonResponse(200, [fakePosition()]),
    [`GET ${ROUTE}/risk`]: risk,
    "GET /api/v1/protections": () => jsonResponse(200, []),
  });
  await renderAppAt(`/portfolios/${PORTFOLIO.id}`);
}

async function riskCard(): Promise<HTMLElement> {
  return screen.findByRole("region", { name: "Risque et performance" });
}

/** Le rapport complet est affiché : ses quatre indicateurs essentiels sont là. */
async function completeRiskCard(): Promise<HTMLElement> {
  const card = await riskCard();
  await within(card).findByRole("region", { name: "Indicateurs de risque essentiels" });
  return card;
}

describe("Risque et performance du portefeuille (RSK-02, UI-08)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("montre les quatre indicateurs essentiels, la VaR avec son niveau et son horizon, et les badges de données", async () => {
    await showPortfolioWithRisk(() => jsonResponse(200, fakeRisk()));

    const card = await completeRiskCard();
    const essentials = normalizeSpaces(
      within(card).getByRole("region", { name: "Indicateurs de risque essentiels" }).textContent,
    );
    expect(essentials).toContain("VaR 95 % à 1 jour (historique)");
    expect(essentials).toContain("152,34 USD");
    expect(essentials).toContain("Volatilité annualisée15,3 %");
    expect(essentials).toContain("Drawdown maximal11,2 %");
    expect(essentials).toContain("Exposition80,0 %");
    const text = normalizeSpaces(card.textContent);
    expect(text).toContain("Rendement sur la période+8,1 %");
    expect(text).toContain("Ratio de Sharpe0,31taux sans risque 3,75 %");
    expect(text).toContain("Les liquidités ne rapportent pas d'intérêts dans le simulateur");
    expect(text).toContain("Bêta0,64face au S&P 500");
    expect(text).toContain("≈ 1,9 positions de même taille");
    expect(within(card).getByText("Synthétique")).toBeInTheDocument();
    expect(within(card).getByText("Réel différé")).toBeInTheDocument();
  });

  it("compare la VaR des trois méthodes et explique comment elle est calculée", async () => {
    await showPortfolioWithRisk(() => jsonResponse(200, fakeRisk()));

    const card = await completeRiskCard();
    const table = within(card).getByRole("table", {
      name: (name) =>
        normalizeSpaces(name) === "VaR 95 % à 1 jour et Expected Shortfall, par méthode",
    });
    const rows = within(table).getAllByRole("row");
    expect(rows).toHaveLength(4);
    expect(normalizeSpaces(rows[3]?.textContent ?? null)).toContain("Monte Carlo");
    expect(normalizeSpaces(rows[3]?.textContent ?? null)).toContain("150,10 USD");
    const text = normalizeSpaces(card.textContent);
    expect(text).toContain(
      "19 séances sur 20 de la période auraient perdu moins de 152,34 USD (1,52 % du portefeuille)",
    );
    expect(text).toContain("252 séances communes, du 24/10/2025 au 26/10/2026");
    expect(text).toContain("S&P 500 (SPX)");
    expect(text).toContain(
      "3,75 %, taux directeur (États-Unis, 2026-09), source : Banque des règlements internationaux.",
    );
  });

  it("explique chaque indicateur par une bulle du glossaire", async () => {
    await showPortfolioWithRisk(() => jsonResponse(200, fakeRisk()));

    const card = await completeRiskCard();
    for (const label of [
      "VaR 95 % à 1 jour (historique)",
      "Volatilité annualisée",
      "Drawdown maximal",
      "Exposition",
      "Rendement sur la période",
      "Ratio de Sharpe",
      "Ratio de Sortino",
      "Bêta",
      "Expected Shortfall (historique)",
      "Concentration (HHI)",
    ]) {
      expect(
        within(card).getByRole("button", {
          name: (name) => normalizeSpaces(name) === `C'est quoi : ${label} ?`,
        }),
      ).toBeInTheDocument();
    }
  });

  it("détaille chaque position, la duration des obligations et les corrélations", async () => {
    await showPortfolioWithRisk(() => jsonResponse(200, fakeRisk()));

    const positions = await screen.findByRole("table", { name: /Risque de chaque position/ });
    const bond = normalizeSpaces(within(positions).getAllByRole("row")[2]?.textContent ?? null);
    expect(bond).toContain("UST-2031");
    expect(bond).toContain("4,33");
    expect(bond).toContain("-138,56 USD");
    const card = screen.getByRole("region", { name: "Risque de chaque position" });
    const text = normalizeSpaces(card.textContent);
    expect(text).toContain("la position qui peut perdre le plus en une séance : KO");
    expect(text).toContain("si les taux montent d'un point, elles perdraient environ 138,56 USD");
    expect(text).toContain(
      "vos positions sont presque sans lien entre elles (au plus -0,12, entre KO et UST-2031)",
    );
  });

  it("note la diversification sur 100, avec ses trois parts et des suggestions (RSK-03)", async () => {
    await showPortfolioWithRisk(() => jsonResponse(200, fakeRisk()));

    const card = await completeRiskCard();
    const panel = within(card).getByRole("region", { name: "Diversification" });
    const text = normalizeSpaces(panel.textContent);
    expect(text).toContain("Diversification moyenne · 43 sur 100");
    expect(text).toContain("9,6 sur 50 · ≈ 1,9 de même taille");
    expect(text).toContain("8,3 sur 25 · 2 sur 4");
    expect(text).toContain("25,0 sur 25 · moyenne -0,12");
    expect(
      within(panel).getByRole("list", { name: "Suggestions de diversification" }).children,
    ).toHaveLength(2);
    expect(within(panel).queryByText("Alerte : diversification faible")).toBeNull();
  });

  it("alerte quand la diversification est faible", async () => {
    await showPortfolioWithRisk(() =>
      jsonResponse(
        200,
        fakeRisk({
          diversificationScore: 5,
          diversificationLevel: "LOW",
          diversificationAdvice: [
            "Diversification faible : 5 sur 100. Un accident sur une seule position pèserait lourd.",
            "KO pèse 100 % de vos positions : allégez-la, ou ajoutez d'autres positions.",
          ],
        }),
      ),
    );

    const card = await completeRiskCard();
    const panel = within(card).getByRole("region", { name: "Diversification" });
    expect(within(panel).getByText("Alerte : diversification faible")).toBeInTheDocument();
    expect(
      within(panel).getByText(
        "Diversification faible : 5 sur 100. Un accident sur une seule position pèserait lourd.",
      ),
    ).toBeInTheDocument();
    expect(
      within(panel).getByRole("list", { name: "Suggestions de diversification" }).children,
    ).toHaveLength(1);
  });

  it("invite à acheter quand le portefeuille n'est qu'en liquidités", async () => {
    await showPortfolioWithRisk(() =>
      jsonResponse(
        200,
        fakeRisk({ status: "NO_POSITION", positions: [], losses: [], correlations: [] }),
      ),
    );

    const card = await riskCard();
    expect(await within(card).findByText("Aucune position à évaluer")).toBeInTheDocument();
    expect(within(card).getByRole("link", { name: "Passer un ordre" })).toHaveAttribute(
      "href",
      `/trade?portfolioId=${PORTFOLIO.id}`,
    );
    expect(screen.queryByRole("region", { name: "Risque de chaque position" })).toBeNull();
  });

  it("dit qu'un historique trop court ne permet pas d'estimer le risque, sans inventer", async () => {
    await showPortfolioWithRisk(() =>
      jsonResponse(
        200,
        fakeRisk({ status: "HISTORY_TOO_SHORT", observations: 29, losses: [], maxDrawdown: null }),
      ),
    );

    const card = await riskCard();
    expect(await within(card).findByText("Historique trop court")).toBeInTheDocument();
    expect(normalizeSpaces(card.textContent)).toContain(
      "n'ont que 29 séances de cotation en commun",
    );
  });

  it("explique une panne du calcul et propose de réessayer", async () => {
    await showPortfolioWithRisk(() =>
      jsonResponse(503, {
        status: 503,
        code: "RISK_UNAVAILABLE",
        detail: "Le calcul du risque est indisponible pour le moment : réessayez dans un instant.",
      }),
    );

    const card = await riskCard();
    expect(
      await within(card).findByText(
        "Le calcul du risque est indisponible pour le moment : réessayez dans un instant.",
      ),
    ).toBeInTheDocument();
    expect(within(card).getByRole("button", { name: "Réessayer" })).toBeInTheDocument();
  });
});
