import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import { stubPlatform } from "@/test/fake-api";
import { FAKE_QUOTES, fakeQuote, marketHandlers, quoteHandlers } from "@/test/fake-market";
import { jsonResponse, renderWithQueryClient } from "@/test/render";

import { MarketsPulseCard } from "./MarketsPulseCard";

const TITLE = "Que se passe-t-il sur les marchés ?";

function renderCard(overrides: Parameters<typeof stubPlatform>[0] = {}) {
  stubPlatform({ ...marketHandlers(), ...quoteHandlers(), ...overrides });
  return renderWithQueryClient(
    <MemoryRouter>
      <MarketsPulseCard title={TITLE} />
    </MemoryRouter>,
  );
}

describe("« Que se passe-t-il sur les marchés ? » (étape C)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    Reflect.deleteProperty(document, "fullscreenEnabled");
    Reflect.deleteProperty(Element.prototype, "requestFullscreen");
  });

  it("montre les places ouvertes d'abord, les plus fortes variations et les derniers titres", async () => {
    renderCard();

    const places = await screen.findByRole("list", { name: "Places de cotation maintenant" });
    const names = within(places)
      .getAllByRole("listitem")
      .map((item) => item.textContent);
    // Ouvertes d'abord (Forex, New York), puis la fermée (Paris)
    expect(names[0]).toContain("En séance");
    expect(names[names.length - 1]).toContain("Euronext Paris");
    expect(names[names.length - 1]).toContain("Fermé");

    const moves = await screen.findByRole("list", { name: "Plus fortes variations du jour" });
    expect(within(moves).getAllByRole("link")[0]).toHaveAttribute(
      "href",
      expect.stringMatching(/^\/markets\//),
    );
    const headlines = await screen.findByRole("list", { name: "Derniers titres" });
    expect(within(headlines).getAllByRole("listitem").length).toBeGreaterThan(0);
  });

  it("prend les plus fortes variations sur tout le catalogue, la plus forte d'abord", async () => {
    // Nvidia n'est pas dans le catalogue d'origine : core-api la choisit quand même (ADR-016)
    const nvidia = fakeQuote({ symbol: "NVDA", price: "201.10", changeRatio: "0.0612" });
    const askedSnapshots: string[][] = [];
    const quotes = quoteHandlers([...FAKE_QUOTES, nvidia]);
    renderCard({
      ...quotes,
      "GET /api/v1/quotes": (init, url) => {
        askedSnapshots.push(url.searchParams.getAll("symbol"));
        return quotes["GET /api/v1/quotes"]?.(init, url) ?? jsonResponse(500, {});
      },
    });

    const moves = await screen.findByRole("list", { name: "Plus fortes variations du jour" });
    const symbols = within(moves)
      .getAllByRole("link")
      .map((link) => link.getAttribute("href"));
    expect(symbols.slice(0, 2)).toEqual(["/markets/NVDA", "/markets/AIR"]);
    expect(within(moves).getByText("+6,12 %")).toBeInTheDocument();
    // Seuls les candidats sont demandés, jamais toutes les cotations du catalogue
    expect(askedSnapshots.every((asked) => asked.length > 0 && asked.includes("NVDA"))).toBe(true);
  });

  it("dit quand les plus fortes variations sont indisponibles, et permet de réessayer", async () => {
    renderCard({
      "GET /api/v1/quotes/movers": () =>
        jsonResponse(503, { status: 503, code: "HTTP_503", detail: "Cotations indisponibles." }),
    });

    expect(await screen.findByText("Cotations indisponibles.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Réessayer" })).toBeInTheDocument();
  });

  it("sans prise en charge du plein écran, ne propose pas le bouton", async () => {
    renderCard();

    await screen.findByRole("list", { name: "Places de cotation maintenant" });
    expect(screen.queryByRole("button", { name: "Plein écran" })).not.toBeInTheDocument();
  });

  it("passe la carte en plein écran avec l'API du navigateur", async () => {
    Object.defineProperty(document, "fullscreenEnabled", { configurable: true, value: true });
    const requestFullscreen = vi.fn(() => Promise.resolve());
    Element.prototype.requestFullscreen = requestFullscreen;
    renderCard();

    await userEvent.click(await screen.findByRole("button", { name: "Plein écran" }));

    expect(requestFullscreen).toHaveBeenCalledTimes(1);
  });
});
