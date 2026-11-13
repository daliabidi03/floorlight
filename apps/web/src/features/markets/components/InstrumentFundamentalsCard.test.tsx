import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { fakeAccount, sessionHandlers, stubPlatform, TRADER_PERMISSIONS } from "@/test/fake-api";
import {
  fakeEquityProfile,
  fakeFundamentals,
  fakeInstrumentDetail,
  fakeMarket,
  KO_EQUITY_FUNDAMENTALS,
  marketHandlers,
} from "@/test/fake-market";
import { readHint } from "@/test/hints";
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
  equity: fakeEquityProfile({ sector: "CONSUMER_STAPLES", sectorLabel: "Consommation de base" }),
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
    await renderAppAt("/markets/KO?onglet=fondamentaux");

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
    await user.click(within(card).getByRole("button", { name: "C'est quoi : PER ?" }));
    expect(await screen.findByText(/Combien d'années de bénéfice actuel/)).toBeInTheDocument();
  });

  it("présente les comptes des deux exercices, la croissance et la nature du dividende", async () => {
    const user = userEvent.setup();
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers([COCA_COLA]) });
    await renderAppAt("/markets/KO?onglet=fondamentaux");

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
      "À retenir : Au cours actuel, Coca-Cola vaut 23,0 fois son bénéfice par action de 2025.",
    );
    expect(await readHint(user, card, "À retenir")).toBe(
      "Au cours actuel, Coca-Cola vaut 23,0 fois son bénéfice par action de 2025 ; son dividende rapporte 2,91 % par an à ce cours.",
    );
    expect(
      within(card).getByRole("link", { name: /U.S. Securities and Exchange Commission/ }),
    ).toBeInTheDocument();
    expect(
      within(card).getByRole("link", {
        name: "Rapport annuel de l'exercice clos le 31/12/2025, déposé à la SEC",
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
    await renderAppAt("/markets/KO?onglet=fondamentaux");

    const card = await findCard();
    expect(
      await within(card).findByText("Ratios au cours non calculés pendant le rejeu"),
    ).toBeInTheDocument();
    expect(normalizeSpaces(card.textContent)).toContain("PERSimulé—");
    expect(within(card).queryByText(/^À retenir/)).not.toBeInTheDocument();
  });

  it("compare les deux zones d'une paire de devises", async () => {
    const user = userEvent.setup();
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers([fakeInstrumentDetail()]) });
    await renderAppAt("/markets/EURUSD?onglet=fondamentaux");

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
    expect(await readHint(user, card, "À retenir")).toContain("attire les capitaux vers le dollar");
  });

  it("dit quand la zone d'une devise n'est pas suivie, sans inventer d'écart", async () => {
    const dinar = fakeInstrumentDetail({
      symbol: "USDTND",
      name: "Dollar américain / Dinar tunisien",
      currency: "TND",
      currencyPair: { baseCurrency: "USD", quoteCurrency: "TND" },
    });
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers([dinar]) });
    await renderAppAt("/markets/USDTND?onglet=fondamentaux");

    const table = await screen.findByRole("table", {
      name: "Taux directeur et inflation des deux zones",
    });
    const headers = within(table)
      .getAllByRole("columnheader")
      .map((header) => header.textContent);
    expect(headers).toEqual(["Indicateur", "États-Unis (USD)", "TND", "Écart"]);
    const card = await findCard();
    expect(
      within(card).getByText(
        "Floorlight ne suit pas encore le taux directeur ni l'inflation de cette zone : TND.",
      ),
    ).toBeInTheDocument();
    expect(normalizeSpaces(card.textContent)).not.toContain("attire les capitaux");
  });

  it("explique une fiche sans comptes enregistrés", async () => {
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers([COCA_COLA]),
      [KO_ROUTE]: () =>
        jsonResponse(200, { ...fakeFundamentals(COCA_COLA), equity: null, sources: [] }),
    });
    await renderAppAt("/markets/KO?onglet=fondamentaux");

    const card = await findCard();
    expect(await within(card).findByText("Aucun compte annuel enregistré")).toBeInTheDocument();
    expect(
      within(card).getByText(/Floorlight lit les comptes publiés à la SEC/),
    ).toBeInTheDocument();
  });

  it("dit pourquoi une société n'a pas de comptes, sans rien inventer", async () => {
    const reason =
      "Siemens ne publie pas ses comptes dans une base structurée gratuite vérifiée : filings.xbrl.org ne contient aucun dépôt allemand.";
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers([COCA_COLA]),
      [KO_ROUTE]: () =>
        jsonResponse(200, {
          ...fakeFundamentals(COCA_COLA),
          equity: null,
          sources: [],
          accountsUnavailableReason: reason,
        }),
    });
    await renderAppAt("/markets/KO?onglet=fondamentaux");

    const card = await findCard();
    expect(await within(card).findByText("Comptes annuels non disponibles")).toBeInTheDocument();
    expect(within(card).getByText(reason)).toBeInTheDocument();
    expect(within(card).queryByText("Aucun compte annuel enregistré")).not.toBeInTheDocument();
  });

  it("signale des comptes d'un exercice ancien, dont le rapport suivant est attendu", async () => {
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers([COCA_COLA]),
      [KO_ROUTE]: () =>
        jsonResponse(200, {
          ...fakeFundamentals(COCA_COLA),
          equity: { ...KO_EQUITY_FUNDAMENTALS, isNewerReportExpected: true },
        }),
    });
    await renderAppAt("/markets/KO?onglet=fondamentaux");

    const card = await findCard();
    expect(await within(card).findByText("Comptes d'un exercice ancien")).toBeInTheDocument();
    expect(normalizeSpaces(card.textContent)).toContain(
      "Ces comptes sont ceux de l'exercice clos le 31/12/2025 : un rapport plus récent devrait déjà être déposé",
    );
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
    await renderAppAt("/markets/KO?onglet=fondamentaux");
    const user = userEvent.setup();

    const card = await findCard();
    const alert = await within(card).findByRole("alert");
    expect(alert).toHaveTextContent("Analyse fondamentale indisponible");

    isDown = false;
    await user.click(within(alert).getByRole("button", { name: "Réessayer" }));
    expect(await within(card).findByText("PER")).toBeInTheDocument();
  });

  it("donne le rendement actuariel d'une obligation et les notes de son émetteur", async () => {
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
    await renderAppAt("/markets/UST-2035?onglet=fondamentaux");

    const card = await findCard();
    const ratings = await within(card).findByRole("table", {
      name: "Notation de l'État émetteur : États-Unis",
    });
    expect(normalizeSpaces(card.textContent)).toContain("Rendement actuarielSimulé5,08 %");
    expect(normalizeSpaces(card.textContent)).toContain("Échéance, dans 9,1 ans15/11/2035");
    const moodys = within(ratings).getByRole("rowheader", { name: "Moody's" }).closest("tr");
    expect(moodys).toHaveTextContent("Aa1");
    expect(moodys).toHaveTextContent("Stable");
    expect(moodys).toHaveTextContent("16/05/2025");
    expect(normalizeSpaces(card.textContent)).toContain(
      "À retenir : Au prix de 94,437, cette obligation rapporte 5,08 % par an jusqu'à son échéance en 2035, plus que son coupon de 4,25 % : elle se négocie sous le pair (100).",
    );
    expect(within(card).getByText("Statistique officielle")).toBeInTheDocument();
  });

  it("explique ce qui fait bouger le prix d'une matière première", async () => {
    const oil = fakeInstrumentDetail({
      symbol: "CL",
      name: "Pétrole brut WTI",
      assetClass: "COMMODITY",
      currencyPair: null,
      commodity: { unit: "baril" },
    });
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers([oil]) });
    await renderAppAt("/markets/CL?onglet=fondamentaux");

    const card = await findCard();
    const factors = await within(card).findByRole("list", {
      name: "Facteurs d'offre et de demande : Pétrole brut WTI",
    });
    const items = within(factors).getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(items[1]).toHaveTextContent("Stocks");
    expect(items[1]).toHaveTextContent("Effet sur le prix : Baisse inattendue des stocks");
    expect(within(factors).getByRole("link", { name: /EIA, Weekly Petroleum/ })).toHaveAttribute(
      "href",
      "https://www.eia.gov/petroleum/supply/weekly/",
    );
    expect(within(card).getByText("Contenu pédagogique")).toBeInTheDocument();
    // Dernier chiffre officiel de l'EIA (étape 3) : 410,625 - 412,517 = -1,892 millions de barils
    const stocks = within(card).getByRole("region", {
      name: /Dernier chiffre officiel : Stocks commerciaux de pétrole brut/,
    });
    expect(normalizeSpaces(stocks.textContent)).toContain("410,6 millions de barils");
    expect(normalizeSpaces(stocks.textContent)).toContain(
      "-1,9 million de barils sur la semaine (412,5 au 16/10/2026)",
    );
    expect(normalizeSpaces(stocks.textContent)).toContain("Semaine close le 23/10/2026");
  });
});
