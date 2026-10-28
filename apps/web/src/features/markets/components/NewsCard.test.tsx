import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { fakeAccount, sessionHandlers, stubPlatform, TRADER_PERMISSIONS } from "@/test/fake-api";
import { fakeInstrumentDetail, fakeMarket, marketHandlers } from "@/test/fake-market";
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
  equity: { sector: "Consommation de base" },
  currencyPair: null,
});

describe("Fil d'actualités (UI-06, OBJ-03)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("donne sur la page Marchés les derniers titres, leur éditeur et leur date", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers() });
    renderAppAt("/markets");

    const list = await screen.findByRole("list", { name: "Actualités financières" });
    const items = within(list).getAllByRole("listitem");
    expect(items).toHaveLength(3);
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
    // 21:04 UTC = 22:04 à Tunis (fuseau des préférences de test)
    expect(items[0]).toHaveTextContent("Yahoo Finance · 27/10/2026 22:04");
    const card = screen.getByRole("region", { name: "Actualités financières" });
    expect(card).toHaveTextContent("n'en garde pas le texte");
    expect(card).toHaveTextContent("dernière lecture le 28/10/2026 04:00");
  });

  it("ne garde sur la fiche d'un instrument que ses actualités", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers([COCA_COLA]) });
    renderAppAt("/markets/KO");

    const list = await screen.findByRole("list", { name: "Actualités : Coca-Cola" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(1);
    expect(screen.getByRole("region", { name: "Actualités : Coca-Cola" })).toHaveTextContent(
      "Titres de Yahoo Finance sur la société.",
    );
  });

  it("explique un fil encore vide", async () => {
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers(),
      [NEWS_ROUTE]: () => jsonResponse(200, { articles: [], sources: [], lastCollectedAt: null }),
    });
    renderAppAt("/markets");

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
    renderAppAt("/markets");
    const user = userEvent.setup();

    const card = await screen.findByRole("region", { name: "Actualités financières" });
    const alert = await within(card).findByRole("alert");
    expect(alert).toHaveTextContent("Actualités indisponibles");

    isDown = false;
    await user.click(within(alert).getByRole("button", { name: "Réessayer" }));
    expect(await within(card).findByText("Aucune actualité pour l'instant")).toBeInTheDocument();
  });
});
