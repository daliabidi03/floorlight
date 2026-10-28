import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { fakeAccount, sessionHandlers, stubPlatform, TRADER_PERMISSIONS } from "@/test/fake-api";
import {
  fakeFundamentals,
  fakeInstrumentDetail,
  fakeMarket,
  KO_EQUITY_FUNDAMENTALS,
  marketHandlers,
} from "@/test/fake-market";
import { jsonResponse, renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });
const COCA_COLA = fakeInstrumentDetail({
  symbol: "KO",
  name: "Coca-Cola",
  assetClass: "EQUITY",
  marketCode: "NYSE",
  currency: "USD",
  tickSize: "0.01",
  description: "Action : une part du capital de l'entreprise.",
  market: fakeMarket({ code: "NYSE", name: "New York Stock Exchange" }),
  equity: { sector: "Consommation de base" },
  currencyPair: null,
});
const KO_ROUTE = "GET /api/v1/market/instruments/KO/fundamentals";

function normalizeSpaces(text: string | null): string {
  return (text ?? "").replace(/[\u00a0\u202f]/g, " ");
}

async function findCard() {
  return screen.findByRole("region", { name: "Analyse fondamentale" });
}

describe("Analyse fondamentale de la fiche actif (ANA-02)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("donne les ratios d'une action au cours du moment, avec leur explication", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers([COCA_COLA]) });
    renderAppAt("/markets/KO");

    const card = await findCard();
    expect(await within(card).findByText("PER")).toBeInTheDocument();
    // Le badge « Simulé » du cours se place entre le libellé et la valeur
    expect(normalizeSpaces(card.textContent)).toContain("PERSimulé23,0");
    expect(normalizeSpaces(card.textContent)).toContain("Rendement du dividendeSimulé2,91 %");
    expect(normalizeSpaces(card.textContent)).toContain("Endettement109,49 %");
    expect(normalizeSpaces(card.textContent)).toContain("BPA dilué 20253,04 USD");
    expect(normalizeSpaces(card.textContent)).toContain(
      "Ratios au cours de 70,00 USD (Simulé) du 27/10/2026 15:00.",
    );
    expect(within(card).getByText("Comptes publiés")).toBeInTheDocument();
    const user = userEvent.setup();
    await user.click(
      within(card).getByRole("button", { name: "C'est quoi : PER (cours / bénéfice) ?" }),
    );
    expect(await screen.findByText(/Combien d'années de bénéfice actuel/)).toBeInTheDocument();
  });

  it("présente les comptes des deux exercices, la croissance et la nature du dividende", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers([COCA_COLA]) });
    renderAppAt("/markets/KO");

    const table = await screen.findByRole("table", {
      name: "Comptes de l'exercice 2025 et de 2024",
    });
    const revenue = within(table)
      .getByRole("rowheader", { name: /Chiffre d'affaires/ })
      .closest("tr");
    expect(normalizeSpaces(revenue?.textContent ?? null)).toContain(
      "47,94 Md USD47,06 Md USD+1,9 %",
    );
    const dividend = within(table).getByRole("rowheader", { name: /Dividende par action/ });
    expect(dividend).toHaveTextContent("versé en 2025");
    const cash = within(table)
      .getByRole("rowheader", { name: /Trésorerie/ })
      .closest("tr");
    expect(cash).toHaveTextContent("—");
    const card = await findCard();
    expect(normalizeSpaces(card.textContent)).toContain(
      "À retenir : Au cours actuel, Coca-Cola vaut 23,0 fois son bénéfice par action de 2025 ; son dividende rapporte 2,91 % par an à ce cours.",
    );
    expect(
      within(card).getByRole("link", { name: /U.S. Securities and Exchange Commission/ }),
    ).toBeInTheDocument();
    expect(
      within(card).getByRole("link", {
        name: "Rapport annuel 2025 déposé à la SEC (formulaire 10-K)",
      }),
    ).toHaveAttribute("href", "https://www.sec.gov/Archives/edgar/data/21344/000162828026010047/");
  });

  it("explique pourquoi les ratios au cours manquent pendant un rejeu", async () => {
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers([COCA_COLA]),
      [KO_ROUTE]: () =>
        jsonResponse(200, {
          ...fakeFundamentals(COCA_COLA),
          equity: {
            ...KO_EQUITY_FUNDAMENTALS,
            ratios: { ...KO_EQUITY_FUNDAMENTALS.ratios, priceEarnings: null, dividendYield: null },
            ratiosStatus: "REPLAY",
          },
        }),
    });
    renderAppAt("/markets/KO");

    const card = await findCard();
    expect(
      await within(card).findByText("Ratios au cours non calculés pendant le rejeu"),
    ).toBeInTheDocument();
    expect(normalizeSpaces(card.textContent)).toContain("PERSimulé—");
    expect(within(card).queryByText(/^À retenir/)).not.toBeInTheDocument();
  });

  it("compare les deux zones d'une paire de devises", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers([fakeInstrumentDetail()]) });
    renderAppAt("/markets/EURUSD");

    const table = await screen.findByRole("table", {
      name: "Taux directeur et inflation des deux zones",
    });
    const headers = within(table)
      .getAllByRole("columnheader")
      .map((header) => header.textContent);
    expect(headers).toEqual(["Indicateur", "Zone euro (EUR)", "États-Unis (USD)", "Écart"]);
    const policyRate = within(table)
      .getByRole("rowheader", { name: /Taux directeur/ })
      .closest("tr");
    expect(normalizeSpaces(policyRate?.textContent ?? null)).toContain("2,50 %");
    expect(normalizeSpaces(policyRate?.textContent ?? null)).toContain("3,875 %");
    expect(normalizeSpaces(policyRate?.textContent ?? null)).toContain("-1,38 pt");
    const card = await findCard();
    expect(within(card).getByText("Statistique officielle")).toBeInTheDocument();
    expect(normalizeSpaces(card.textContent)).toContain("attire les capitaux vers le dollar");
  });

  it("explique une fiche sans comptes enregistrés", async () => {
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers([COCA_COLA]),
      [KO_ROUTE]: () =>
        jsonResponse(200, { ...fakeFundamentals(COCA_COLA), equity: null, sources: [] }),
    });
    renderAppAt("/markets/KO");

    const card = await findCard();
    expect(await within(card).findByText("Aucun compte annuel enregistré")).toBeInTheDocument();
  });

  it("affiche une erreur compréhensible et permet de réessayer", async () => {
    let isDown = true;
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers([COCA_COLA]),
      [KO_ROUTE]: () =>
        isDown
          ? jsonResponse(503, { status: 503, code: "HTTP_503", detail: "Service indisponible." })
          : jsonResponse(200, fakeFundamentals(COCA_COLA)),
    });
    renderAppAt("/markets/KO");
    const user = userEvent.setup();

    const card = await findCard();
    const alert = await within(card).findByRole("alert");
    expect(alert).toHaveTextContent("Analyse fondamentale indisponible");

    isDown = false;
    await user.click(within(alert).getByRole("button", { name: "Réessayer" }));
    expect(await within(card).findByText("PER")).toBeInTheDocument();
  });

  it("n'affiche pas de fiche pour une obligation dans cette étape", async () => {
    const bond = fakeInstrumentDetail({
      symbol: "UST-2035",
      name: "Trésor US 4,25 % 2035",
      assetClass: "BOND",
      currencyPair: null,
      bond: {
        issuer: "Trésor des États-Unis",
        couponRate: "0.0425",
        maturityDate: "2035-11-15",
        couponFrequency: 2,
        faceValue: "100",
        creditSpreadBps: 0,
        isRepresentativeIssue: true,
      },
    });
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers([bond]) });
    renderAppAt("/markets/UST-2035");

    expect(await screen.findByRole("heading", { level: 1, name: /Trésor US/ })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Analyse fondamentale" })).not.toBeInTheDocument();
  });
});
