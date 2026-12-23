import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ANONYMOUS_HANDLERS, stubPlatform } from "@/test/fake-api";
import { homeHandlers } from "@/test/fake-home";
import { BOND_CANDLES, publicReadHandlers, RESERVED_REASON } from "@/test/fake-public";
import { jsonResponse, renderAppAt } from "@/test/render";

const BOND_CANDLES_ROUTE = "GET /api/v1/market/public/instruments/UST-2031/candles";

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
    // Une seule invitation dans la page (audit de design), et un aperçu étiqueté « Simulé »
    expect(within(quote).queryByRole("link", { name: "Commencer gratuitement" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Se connecter pour trader" })).toBeNull();
    const demo = screen.getByRole("region", { name: "Aperçu avec un cours simulé" });
    expect(within(demo).getByText("Simulé")).toBeInTheDocument();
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

  it("rien de l'ancienne fiche publique ne disparaît : chaque carte vit dans son onglet (EXT-23)", async () => {
    visitorPlatform();
    await renderAppAt("/markets/UST-2031");
    const user = userEvent.setup();

    await user.click(await screen.findByRole("tab", { name: "Données et provenance" }));
    expect(await screen.findByRole("heading", { name: /^Caractéristiques/ })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /^Horaires/ })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /^Historique/ })).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Liens officiels" }));
    expect(await screen.findByRole("heading", { name: "Liens officiels" })).toBeInTheDocument();
    // Trader reste à portée de vue, quel que soit l'onglet
    expect(screen.getByRole("link", { name: "Se connecter pour trader" })).toBeInTheDocument();
  });

  it("ne demande pas les bougies ni les titres tant que leur onglet n'est pas ouvert", async () => {
    const fetchSpy = visitorPlatform();
    await renderAppAt("/markets/UST-2031?onglet=liens");

    await screen.findByRole("heading", { name: "Liens officiels" });

    const asked = fetchSpy.mock.calls.map(([input]) => input);
    expect(asked.some((url) => url.includes("/candles"))).toBe(false);
    expect(asked.some((url) => url.includes("/public/news"))).toBe(false);
  });

  it("le graphique prend la place de son squelette sans recréer la carte", async () => {
    const handlers = publicReadHandlers();
    const candlesHandler = handlers[BOND_CANDLES_ROUTE];
    if (candlesHandler === undefined) throw new Error("bougies de test manquantes");
    let answerCandles = (): void => undefined;
    const candles = new Promise<Response>((resolve) => {
      answerCandles = () => {
        resolve(jsonResponse(200, BOND_CANDLES));
      };
    });
    stubPlatform({
      ...ANONYMOUS_HANDLERS,
      ...homeHandlers(),
      ...handlers,
      [BOND_CANDLES_ROUTE]: () => candles,
    });
    await renderAppAt("/markets/UST-2031");

    const card = await screen.findByRole("region", { name: "Un an de séances" });
    expect(card.querySelector("[aria-busy]")).not.toBeNull();

    answerCandles();

    await waitFor(() => {
      expect(card.querySelector("[aria-busy]")).toBeNull();
    });
    expect(card).toBeInTheDocument();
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
