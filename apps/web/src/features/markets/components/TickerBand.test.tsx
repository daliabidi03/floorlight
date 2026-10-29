import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { fakeAccount, sessionHandlers, stubPlatform, TRADER_PERMISSIONS } from "@/test/fake-api";
import { fakeQuote, marketHandlers, quoteHandlers } from "@/test/fake-market";
import { emitQuote } from "@/test/fake-realtime";
import { renderAppAt } from "@/test/render";

// L'écran du tableau de bord est chargé à la demande : sur une machine chargée, son premier
// chargement dépassait à lui seul l'attente d'une seconde du premier test (vu aussi sur dd95ad0).
// Le module est chargé d'avance : les tests portent sur le bandeau, pas sur le téléchargement.
import "@/features/dashboard/components/DashboardPage";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });

function platform() {
  stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers(), ...quoteHandlers() });
}

describe("Bandeau des cotations (docs/02 §4, UI-06)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("affiche chaque cotation avec sa variation, une seule fois pour les lecteurs d'écran", async () => {
    platform();
    renderAppAt("/dashboard");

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

  it("garde sa place en attendant les premières cotations : rien ne bouge à leur arrivée", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers(), ...quoteHandlers([]) });
    renderAppAt("/dashboard");

    const band = await screen.findByRole("region", { name: "Bandeau des cotations" });
    expect(band).toHaveAttribute("aria-busy", "true");
    expect(within(band).getByText("En attente des premières cotations…")).toBeInTheDocument();
    expect(within(band).queryByRole("list")).not.toBeInTheDocument();
  });

  it("met à jour un prix poussé par WebSocket, avec le flash du sens du mouvement", async () => {
    platform();
    renderAppAt("/dashboard");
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
    renderAppAt("/dashboard");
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
    renderAppAt("/dashboard");

    const band = await screen.findByRole("region", { name: "Bandeau des cotations" });
    await within(band).findByRole("link", { name: /KO/ });
    expect(band.querySelector(".animate-ticker")).toBeNull();
    expect(within(band).queryByRole("button")).not.toBeInTheDocument();
  });
});
