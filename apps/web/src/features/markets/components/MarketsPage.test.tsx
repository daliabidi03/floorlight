import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { fakeAccount, sessionHandlers, stubPlatform, TRADER_PERMISSIONS } from "@/test/fake-api";
import { FAKE_INSTRUMENTS, marketHandlers } from "@/test/fake-market";
import { jsonResponse, renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });

describe("Marchés (UI-06, OBJ-02, TRD-01)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("liste les instruments avec leur place de cotation et son état", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers() });
    await renderAppAt("/markets");

    const table = await screen.findByRole("table", { name: "Tous les instruments" });
    const airbus = within(table)
      .getByRole("link", { name: /Airbus/ })
      .closest("tr");
    expect(airbus).toHaveTextContent("Euronext Paris");
    expect(airbus).toHaveTextContent("Fermé");
    expect(airbus).toHaveTextContent("EUR");
    const cocaCola = within(table).getByRole("link", { name: /Coca-Cola/ });
    expect(cocaCola).toHaveAttribute("href", "/markets/KO");
    expect(cocaCola.closest("tr")).toHaveTextContent("En séance");
  });

  it("ne montre que les instruments d'une place choisie sur la carte des places (EXT-11)", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers() });
    const { router } = await renderAppAt("/markets?place=EURONEXT_PARIS");
    const user = userEvent.setup();

    expect(await screen.findByText("Place : Euronext Paris")).toBeInTheDocument();
    const table = await screen.findByRole("table", { name: "Tous les instruments" });
    expect(within(table).getByText("Airbus")).toBeInTheDocument();
    expect(within(table).queryByText("Coca-Cola")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Toutes les places" }));
    expect(await within(table).findByText("Coca-Cola")).toBeInTheDocument();
    expect(router.state.location.search).toBe("");
  });

  it("explique chaque colonne par une bulle du glossaire central (EXT-08)", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers() });
    await renderAppAt("/markets");

    const table = await screen.findByRole("table", { name: "Tous les instruments" });
    for (const header of [
      "Instrument",
      "Dernier cours",
      "Variation",
      "Place de cotation",
      "Devise",
    ]) {
      expect(within(table).getByRole("button", { name: `C'est quoi : ${header} ?` })).toBeVisible();
    }
    await userEvent.click(within(table).getByRole("button", { name: "C'est quoi : Variation ?" }));
    expect(await screen.findByText(/Écart entre le dernier cours et la clôture/)).toBeVisible();
  });

  it("range les instruments par classe d'actif dans des onglets", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers() });
    await renderAppAt("/markets");
    const user = userEvent.setup();

    await user.click(await screen.findByRole("tab", { name: "Devises (1)" }));

    const table = screen.getByRole("table", { name: "Devises" });
    expect(within(table).getAllByRole("link")).toHaveLength(1);
    expect(table).toHaveTextContent("Euro / Dollar américain");
    expect(screen.getByRole("tab", { name: "Actions (2)" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Obligations (0)" })).toBeInTheDocument();
  });

  it("range les indices dans leur onglet, marqués non négociables", async () => {
    const instruments = [
      ...FAKE_INSTRUMENTS,
      {
        symbol: "SPX",
        name: "S&P 500",
        assetClass: "INDEX" as const,
        marketCode: "NYSE",
        currency: "USD",
        tickSize: "0.01",
        lotSize: "1",
        isTradable: false,
      },
    ];
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers(),
      "GET /api/v1/market/instruments": () => jsonResponse(200, instruments),
    });
    await renderAppAt("/markets");
    const user = userEvent.setup();

    await user.click(await screen.findByRole("tab", { name: "Indices (1)" }));

    const row = within(screen.getByRole("table", { name: "Indices" }))
      .getByRole("link", { name: /S&P 500/ })
      .closest("tr");
    expect(row).toHaveTextContent("Non négociable");
    expect(row).toHaveTextContent("New York Stock Exchange");
  });

  it("recherche par nom ou symbole, et explique une recherche sans résultat", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers() });
    await renderAppAt("/markets");
    const user = userEvent.setup();
    const search = await screen.findByLabelText("Rechercher un instrument");

    await user.type(search, "airb");
    expect(screen.getByRole("tab", { name: "Tous (1)" })).toBeInTheDocument();

    await user.clear(search);
    await user.type(search, "introuvable");
    expect(screen.getByText("Aucun instrument ne correspond")).toBeInTheDocument();
  });

  it("affiche une erreur compréhensible et permet de réessayer", async () => {
    let isCatalogueDown = true;
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers(),
      "GET /api/v1/market/instruments": () =>
        isCatalogueDown
          ? jsonResponse(503, { status: 503, code: "HTTP_503", detail: "Service indisponible." })
          : jsonResponse(200, []),
    });
    await renderAppAt("/markets");
    const user = userEvent.setup();

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Service indisponible.");

    isCatalogueDown = false;
    await user.click(within(alert).getByRole("button", { name: "Réessayer" }));
    expect(await screen.findByText("Aucun instrument ne correspond")).toBeInTheDocument();
  });
});
