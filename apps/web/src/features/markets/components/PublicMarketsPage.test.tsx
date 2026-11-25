import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ANONYMOUS_HANDLERS, stubPlatform } from "@/test/fake-api";
import { homeHandlers } from "@/test/fake-home";
import { publicReadHandlers } from "@/test/fake-public";
import { jsonResponse, renderAppAt } from "@/test/render";

function visitorPlatform(overrides = {}) {
  return stubPlatform({
    ...ANONYMOUS_HANDLERS,
    ...homeHandlers(),
    ...publicReadHandlers(overrides),
  });
}

function normalized(text: string | null): string {
  return (text ?? "").replace(/[\u00a0\u202f]/g, " ");
}

describe("Marchés pour un visiteur (ADR-029 D1, D2, D3)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("nomme sa colonne d'après ce qu'elle montre : la classe, ou le secteur d'une action (EXT-241, V-45)", async () => {
    visitorPlatform();
    await renderAppAt("/markets");

    expect(
      await screen.findByRole("columnheader", { name: /Classe ou secteur/, hidden: true }),
    ).toBeInTheDocument();
  });

  it("montre tout le catalogue : un cours calculé avec son badge, un cours tiers réservé", async () => {
    visitorPlatform();
    await renderAppAt("/markets");

    expect(screen.getByRole("heading", { level: 1, name: "Les marchés" })).toBeInTheDocument();
    const table = await screen.findByRole("table", { name: "Instruments du catalogue" });
    const bond = within(table).getByRole("row", { name: /Bon du Trésor américain 2031/ });
    expect(normalized(bond.textContent)).toContain("98,40");
    expect(within(bond).getByText("Calculé")).toBeInTheDocument();
    expect(
      within(bond).getByRole("link", { name: "Bon du Trésor américain 2031" }),
    ).toHaveAttribute("href", "/markets/UST-2031");
    const coke = within(table).getByRole("row", { name: /Coca-Cola/ });
    expect(within(coke).getByText("Visible après connexion")).toBeInTheDocument();
    // Aucun cours de Coca-Cola, aucun nombre à décimales sur sa ligne
    expect(normalized(coke.textContent)).not.toMatch(/\d,\d/);
    // La raison est dite une fois, en tête, avec son explication sur la page Sources
    expect(screen.getByRole("link", { name: "Pourquoi ?" })).toHaveAttribute(
      "href",
      "/sources#cours-reserves",
    );
    // Le décompte, au-dessus du tableau
    expect(
      screen.getByText(
        (_content, element) =>
          element?.tagName === "P" && normalized(element.textContent) === "4 instruments",
      ),
    ).toBeInTheDocument();
  });

  it("la recherche et la classe d'actifs passent dans l'adresse et dans la demande au serveur", async () => {
    const fetchSpy = visitorPlatform();
    await renderAppAt("/markets");
    await screen.findByRole("table", { name: "Instruments du catalogue" });

    await userEvent.click(screen.getByRole("radio", { name: /Obligations/ }));
    await waitFor(() => {
      expect(fetchSpy.mock.calls.some(([input]) => input.includes("assetClass=BOND"))).toBe(true);
    });
    const table = await screen.findByRole("table", { name: "Instruments du catalogue" });
    await waitFor(() => {
      expect(within(table).queryByRole("row", { name: /Coca-Cola/ })).not.toBeInTheDocument();
    });

    await userEvent.type(screen.getByRole("searchbox", { name: "Rechercher un instrument" }), "zz");
    expect(await screen.findByText("Aucun instrument ne correspond")).toBeInTheDocument();
    await waitFor(() => {
      expect(fetchSpy.mock.calls.some(([input]) => input.includes("query=zz"))).toBe(true);
    });
  });

  it("un lien filtré (pied de page, planète) arrive avec ses filtres visibles et retirables (EXT-97)", async () => {
    const fetchSpy = visitorPlatform();
    const { router } = await renderAppAt("/markets?classe=EQUITY&place=NYSE");
    await screen.findByRole("table", { name: "Instruments du catalogue" });

    expect(screen.getByRole("radio", { name: /Actions/ })).toBeChecked();
    const chips = await screen.findByRole("list", { name: "Filtres actifs" });
    await waitFor(() => {
      expect(within(chips).getByText("New York Stock Exchange")).toBeInTheDocument();
    });
    expect(within(chips).getByText("Actions")).toBeInTheDocument();
    expect(
      fetchSpy.mock.calls.some(
        ([input]) => input.includes("assetClass=EQUITY") && input.includes("marketCode=NYSE"),
      ),
    ).toBe(true);

    await userEvent.click(within(chips).getByRole("button", { name: /New York Stock Exchange/ }));
    await waitFor(() => {
      expect(router.state.location.search).toBe("?classe=EQUITY");
    });
  });

  it("un catalogue illisible le dit et propose de réessayer", async () => {
    visitorPlatform({
      "GET /api/v1/market/public/instruments/page": () =>
        jsonResponse(503, { status: 503, code: "UNAVAILABLE", detail: "Moteur indisponible" }),
    });
    await renderAppAt("/markets");

    expect(
      await screen.findByText("Le catalogue est indisponible pour le moment."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Réessayer/ })).toBeInTheDocument();
  });
});
