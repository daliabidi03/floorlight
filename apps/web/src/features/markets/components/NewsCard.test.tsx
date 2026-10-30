import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { fakeAccount, sessionHandlers, stubPlatform, TRADER_PERMISSIONS } from "@/test/fake-api";
import {
  fakeEquityProfile,
  fakeInstrumentDetail,
  fakeMarket,
  marketHandlers,
} from "@/test/fake-market";
import { jsonResponse, renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });
const NEWS_ROUTE = "GET /api/v1/market/news";
const COCA_COLA = fakeInstrumentDetail({
  symbol: "KO",
  name: "Coca-Cola",
  assetClass: "EQUITY",
  marketCode: "NYSE",
  currency: "USD",
  market: fakeMarket({ code: "NYSE", name: "New York Stock Exchange" }),
  equity: fakeEquityProfile({ sector: "CONSUMER_STAPLES", sectorLabel: "Consommation de base" }),
  currencyPair: null,
});

describe("Fil d'actualités (UI-06, OBJ-03)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("donne sur la page Marchés les derniers titres, leur éditeur et leur date", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers() });
    await renderAppAt("/markets");

    const list = await screen.findByRole("list", { name: "Actualités financières" });
    const items = within(list).getAllByRole("listitem");
    expect(items).toHaveLength(4);
    const link = within(list).getByRole("link", { name: /We have the momentum/ });
    expect(link).toHaveAttribute(
      "href",
      "https://finance.yahoo.com/video/coca-cola-ceo-we-have-the-momentum",
    );
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    // Titre en anglais : déclaré comme tel pour la synthèse vocale (WCAG 3.1.2)
    expect(link).toHaveAttribute("lang", "en");
    expect(link).toHaveAccessibleName(/\(nouvel onglet\)$/);
    // 21:04 UTC = 22:04 à Tunis (fuseau des préférences de test) ; thème et langue du titre
    expect(items[0]).toHaveTextContent(
      "Yahoo Finance · 27/10/2026 22:04 · Entreprises · en anglais",
    );
    const card = screen.getByRole("region", { name: "Actualités financières" });
    expect(card).toHaveTextContent("n'en garde pas le texte");
    expect(card).toHaveTextContent("dernière lecture le 28/10/2026 04:00");
  });

  it("filtre le fil par langue et par source, et explique un filtre sans résultat", async () => {
    const user = userEvent.setup();
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers() });
    await renderAppAt("/markets");
    const card = await screen.findByRole("region", { name: "Actualités financières" });
    await within(card).findByRole("list", { name: "Actualités financières" });

    await user.selectOptions(await within(card).findByLabelText("Langue"), "fr");

    const french = await within(card).findByRole("link", { name: /TUNINDEX gagne 0,4 %/ });
    expect(french).toHaveAttribute("lang", "fr");
    const headlines = within(card).getByRole("list", { name: "Actualités financières" });
    expect(within(headlines).getAllByRole("listitem")).toHaveLength(1);
    expect(french.closest("li")).toHaveTextContent(
      "AllAfrica · 27/10/2026 11:00 · Tunisie · en français",
    );

    await user.selectOptions(within(card).getByLabelText("Source"), "ECB_RSS");
    expect(
      await within(card).findByText("Aucune actualité ne correspond à ces filtres"),
    ).toBeInTheDocument();
    expect(within(card).getByLabelText("Instrument")).toHaveDisplayValue("Tous les instruments");
  });

  it("ne garde sur la fiche d'un instrument que ses actualités", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers([COCA_COLA]) });
    await renderAppAt("/markets/KO");

    const list = await screen.findByRole("list", { name: "Actualités : Coca-Cola" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(1);
    expect(screen.getByRole("region", { name: "Actualités : Coca-Cola" })).toHaveTextContent(
      "Titres de Yahoo Finance sur la société, et ceux des autres éditeurs qui la citent.",
    );
  });

  it("explique un fil encore vide", async () => {
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers(),
      [NEWS_ROUTE]: () => jsonResponse(200, { articles: [], sources: [], lastCollectedAt: null }),
    });
    await renderAppAt("/markets");

    const card = await screen.findByRole("region", { name: "Actualités financières" });
    expect(await within(card).findByText("Aucune actualité pour l'instant")).toBeInTheDocument();
  });

  it("affiche une erreur compréhensible et permet de réessayer", async () => {
    let isDown = true;
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers(),
      [NEWS_ROUTE]: () =>
        isDown
          ? jsonResponse(503, { status: 503, code: "HTTP_503", detail: "Service indisponible." })
          : jsonResponse(200, { articles: [], sources: [], lastCollectedAt: null }),
    });
    await renderAppAt("/markets");
    const user = userEvent.setup();

    const card = await screen.findByRole("region", { name: "Actualités financières" });
    const alert = await within(card).findByRole("alert");
    expect(alert).toHaveTextContent("Actualités indisponibles");

    isDown = false;
    await user.click(within(alert).getByRole("button", { name: "Réessayer" }));
    expect(await within(card).findByText("Aucune actualité pour l'instant")).toBeInTheDocument();
  });
});
