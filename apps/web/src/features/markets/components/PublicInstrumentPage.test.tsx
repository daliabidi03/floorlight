import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ANONYMOUS_HANDLERS, stubPlatform } from "@/test/fake-api";
import { homeHandlers } from "@/test/fake-home";
import { publicReadHandlers, RESERVED_REASON } from "@/test/fake-public";
import { renderAppAt } from "@/test/render";

function visitorPlatform() {
  return stubPlatform({ ...ANONYMOUS_HANDLERS, ...homeHandlers(), ...publicReadHandlers() });
}

function normalized(text: string | null): string {
  return (text ?? "").replace(/[\u00a0\u202f]/g, " ");
}

describe("fiche d'un instrument pour un visiteur (ADR-029 D2, D3)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("un cours tiers est réservé : la raison, la connexion qui ramène à la fiche, aucun prix", async () => {
    const fetchSpy = visitorPlatform();
    await renderAppAt("/markets/KO");

    expect(await screen.findByRole("heading", { level: 1, name: /Coca-Cola/ })).toBeInTheDocument();
    const quote = screen.getByRole("region", { name: "Dernier cours" });
    expect(within(quote).getByText(RESERVED_REASON)).toBeInTheDocument();
    expect(within(quote).getByRole("link", { name: "Se connecter" })).toHaveAttribute(
      "href",
      "/login?redirection=%2Fmarkets%2FKO",
    );
    expect(within(quote).getByRole("link", { name: "Commencer gratuitement" })).toHaveAttribute(
      "href",
      "/register",
    );
    // Les bougies d'un cours réservé ne sont jamais demandées
    expect(fetchSpy.mock.calls.some(([input]) => input.includes("/KO/candles"))).toBe(false);
    expect(screen.queryByRole("region", { name: "Un an de séances" })).not.toBeInTheDocument();
  });

  it("un prix calculé se lit avec sa variation, son badge, son graphique ; trader demande un compte", async () => {
    visitorPlatform();
    await renderAppAt("/markets/UST-2031");

    expect(
      await screen.findByRole("heading", { level: 1, name: /Bon du Trésor américain 2031/ }),
    ).toBeInTheDocument();
    const quote = screen.getByRole("region", { name: "Dernier cours" });
    expect(normalized(quote.textContent)).toContain("98,40 USD");
    expect(normalized(quote.textContent)).toContain("+0,41 %");
    expect(within(quote).getByText("Calculé")).toBeInTheDocument();
    expect(await screen.findByRole("region", { name: "Un an de séances" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Se connecter pour trader" })).toHaveAttribute(
      "href",
      "/login?redirection=%2Fmarkets%2FUST-2031",
    );
  });

  it("un symbole inconnu le dit et renvoie vers la liste des marchés", async () => {
    visitorPlatform();
    await renderAppAt("/markets/NOPE");

    expect(await screen.findByText("Instrument introuvable")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Voir les marchés" })).toHaveAttribute(
      "href",
      "/markets",
    );
  });
});
