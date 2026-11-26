import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { InstrumentSummary } from "@/shared/lib/api/generated/market-engine";
import { fakeAccount, sessionHandlers, stubPlatform, TRADER_PERMISSIONS } from "@/test/fake-api";
import {
  catalogueHandlers,
  FAKE_INSTRUMENTS,
  FAKE_QUOTES,
  fakeQuote,
  marketHandlers,
  quoteHandlers,
} from "@/test/fake-market";
import { emitQuote } from "@/test/fake-realtime";
import { jsonResponse, renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });

/**
 * Le bandeau fait partie du cadre de l'application : il est sur chaque écran. Les tests ouvrent un
 * écran léger, l'historique sans transaction. Le bandeau rend ses cotations en priorité basse
 * (useDeferredValue), après le reste de l'écran : sur le tableau de bord, l'attente du test
 * mesurait d'abord le rendu de tous ses widgets, plus d'une seconde sur une machine chargée.
 */
const SHELL_SCREEN = "/transactions";
const EMPTY_HISTORY = {
  "GET /api/v1/portfolios": () => jsonResponse(200, []),
  "GET /api/v1/executions": () =>
    jsonResponse(200, { items: [], page: 0, size: 25, totalCount: 0 }),
};

function platform() {
  stubPlatform({
    ...sessionHandlers(TRADER),
    ...marketHandlers(),
    ...quoteHandlers(),
    ...EMPTY_HISTORY,
  });
}

describe("Bandeau des cotations (docs/02 §4, UI-06)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("affiche chaque cotation avec sa variation, une seule fois pour les lecteurs d'écran", async () => {
    platform();
    await renderAppAt(SHELL_SCREEN);

    // Le bandeau attend d'abord les cotations, à sa hauteur, puis les montre
    const coca = await screen.findByRole("link", { name: /KO 91,41/ });
    const band = screen.getByRole("region", { name: "Bandeau des cotations" });
    expect(band).toContainElement(coca);
    expect(within(band).getAllByRole("list")).toHaveLength(1);
    expect(coca).toHaveAttribute("href", "/markets/KO");
    expect(within(band).getByRole("link", { name: /AIR 190,50/ })).toHaveTextContent("-1,16 %");
    // La copie qui sert au défilement continu est cachée aux lecteurs d'écran
    expect(within(band).getAllByRole("link", { name: /KO/ })).toHaveLength(1);
  });

  it("montre la petite image de chaque instrument, ou ses initiales sans image (EXT-65)", async () => {
    const [coca, ...others] = FAKE_INSTRUMENTS;
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers(),
      ...catalogueHandlers([
        ...(coca === undefined ? [] : [{ ...coca, logoUrl: "/api/v1/market/public/logos/KO" }]),
        ...others,
      ]),
      ...quoteHandlers(),
      ...EMPTY_HISTORY,
    });
    await renderAppAt(SHELL_SCREEN);

    const cocaLink = await screen.findByRole("link", { name: /KO 91,41/ });
    expect(cocaLink.querySelector("img")).toHaveAttribute("src", "/api/v1/market/public/logos/KO");
    const airbus = screen.getByRole("link", { name: /AIR 190,50/ });
    expect(airbus.querySelector("img")).toBeNull();
    // Deux lettres pour un nom d'un seul mot, comme les autres (EXT-242)
    expect(airbus).toHaveTextContent(/^AIAIR/);
  });

  it("ne fait défiler que les instruments du catalogue d'origine, pas les 1 000 (ADR-016)", async () => {
    const bbva: InstrumentSummary = {
      symbol: "BBVA",
      name: "BBVA",
      assetClass: "EQUITY",
      marketCode: "BME",
      currency: "EUR",
      tickSize: "0.005",
      lotSize: "1",
      isTradable: true,
      quoteProvider: "YAHOO_FINANCE",
      quoteDelayMinutes: 15,
      sector: "FINANCIALS",
      sectorLabel: "Finance",
      isFeatured: false,
    };
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers(),
      ...catalogueHandlers([...FAKE_INSTRUMENTS, bbva]),
      ...quoteHandlers([...FAKE_QUOTES, fakeQuote({ symbol: "BBVA", price: "11.42" })]),
      ...EMPTY_HISTORY,
    });
    await renderAppAt(SHELL_SCREEN);

    const coca = await screen.findByRole("link", { name: /KO 91,41/ });
    const band = screen.getByRole("region", { name: "Bandeau des cotations" });
    expect(band).toContainElement(coca);
    expect(within(band).queryByRole("link", { name: /BBVA/ })).not.toBeInTheDocument();
  });

  it("lit le seul catalogue d'origine, jamais le catalogue entier (EXT-129)", async () => {
    const featuredRequests: string[] = [];
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers(),
      ...quoteHandlers(FAKE_QUOTES),
      ...EMPTY_HISTORY,
      // Le catalogue entier ne répond pas : le bandeau doit s'en passer
      "GET /api/v1/market/instruments": (_init, url) => {
        if (url.searchParams.get("featuredOnly") !== "true") {
          return jsonResponse(503, {});
        }
        featuredRequests.push(url.search);
        return jsonResponse(200, FAKE_INSTRUMENTS);
      },
    });
    await renderAppAt(SHELL_SCREEN);

    const band = await screen.findByRole("region", { name: "Bandeau des cotations" });
    expect(await within(band).findByRole("link", { name: /KO 91,41/ })).toBeInTheDocument();
    expect(featuredRequests).toContain("?featuredOnly=true");
  });

  it("garde sa place en attendant les premières cotations : rien ne bouge à leur arrivée", async () => {
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers(),
      ...quoteHandlers([]),
      ...EMPTY_HISTORY,
    });
    await renderAppAt(SHELL_SCREEN);

    const band = await screen.findByRole("region", { name: "Bandeau des cotations" });
    expect(band).toHaveAttribute("aria-busy", "true");
    expect(within(band).getByText("En attente des premières cotations…")).toBeInTheDocument();
    expect(within(band).queryByRole("list")).not.toBeInTheDocument();
  });

  it("met à jour un prix poussé par WebSocket, avec le flash du sens du mouvement", async () => {
    platform();
    await renderAppAt(SHELL_SCREEN);
    const band = await screen.findByRole("region", { name: "Bandeau des cotations" });
    await within(band).findByRole("link", { name: /KO 91,41/ });

    await emitQuote(
      "/topic/quotes/KO",
      fakeQuote({ price: "91.52", sequence: 11, generatedAt: "2026-10-27T14:00:01Z" }),
    );

    // La liste lue par les lecteurs d'écran (la copie de défilement est cachée)
    const [visibleList] = within(band).getAllByRole("list");
    if (visibleList === undefined) {
      throw new Error("liste des cotations absente");
    }
    const price = within(visibleList).getByText("91,52");
    expect(price).toHaveClass("animate-flash-up");
    expect(price).toHaveAttribute("data-generated-at", "2026-10-27T14:00:01Z");
  });

  it("se met en pause au clavier ou à la souris (WCAG 2.2.2)", async () => {
    platform();
    await renderAppAt(SHELL_SCREEN);
    const user = userEvent.setup();

    await user.click(
      await screen.findByRole("button", { name: "Mettre en pause le défilement des cotations" }),
    );

    expect(
      screen.getByRole("button", { name: "Reprendre le défilement des cotations" }),
    ).toBeInTheDocument();
    const band = screen.getByRole("region", { name: "Bandeau des cotations" });
    expect(band.querySelector(".animate-ticker")).toBeNull();
  });

  it("reste immobile si l'utilisateur a demandé moins d'animations", async () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn((query: string) => ({
        matches: query.includes("min-width") || query.includes("prefers-reduced-motion"),
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    );
    platform();
    await renderAppAt(SHELL_SCREEN);

    const band = await screen.findByRole("region", { name: "Bandeau des cotations" });
    await within(band).findByRole("link", { name: /KO/ });
    expect(band.querySelector(".animate-ticker")).toBeNull();
    expect(within(band).queryByRole("button")).not.toBeInTheDocument();
  });
});
