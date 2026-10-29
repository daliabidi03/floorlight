import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import { stubPlatform } from "@/test/fake-api";
import { marketHandlers, quoteHandlers } from "@/test/fake-market";
import { renderWithQueryClient } from "@/test/render";

import { MarketsPulseCard } from "./MarketsPulseCard";

const TITLE = "Que se passe-t-il sur les marchés ?";

function renderCard() {
  stubPlatform({ ...marketHandlers(), ...quoteHandlers() });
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
