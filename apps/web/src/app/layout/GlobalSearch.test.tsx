import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { RegisteredPlaceResponse } from "@/shared/lib/api/generated/market-engine";
import { fakeAccount, sessionHandlers, stubPlatform, TRADER_PERMISSIONS } from "@/test/fake-api";
import { fakeEquityProfile, fakeInstrumentDetail, marketHandlers } from "@/test/fake-market";
import { jsonResponse, renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });
const AIRBUS = fakeInstrumentDetail({
  symbol: "AIR",
  name: "Airbus",
  assetClass: "EQUITY",
  currencyPair: null,
  equity: fakeEquityProfile({
    sector: "INDUSTRIALS",
    sectorLabel: "Industrie",
    activity: "Aéronautique et défense",
  }),
});

const PLACE_REGISTRY = "GET /api/v1/market/public/place-registry";
const AMMAN: RegisteredPlaceResponse = {
  mic: "XAMM",
  name: "Amman Stock Exchange",
  isoName: "AMMAN STOCK EXCHANGE",
  countryCode: "JO",
  city: "Amman",
  timezone: "Asia/Amman",
  website: "https://www.exchange.jo",
  isWfeMember: true,
  marketCode: null,
  sessionState: null,
  nextChangeAt: null,
  indexName: "ASE General",
  indexSymbol: null,
  components: "NO_FREE_LIST",
  componentCount: 0,
};

describe("Recherche globale Ctrl+K (docs/02 §7, EXT-196)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("s'ouvre avec Ctrl+K depuis n'importe quel écran et ouvre la fiche choisie au clavier", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers([AIRBUS]) });
    await renderAppAt("/dashboard");
    const user = userEvent.setup();
    await screen.findByRole("button", { name: /Rechercher dans Floorlight/ });

    await user.keyboard("{Control>}k{/Control}");
    const search = screen.getByRole("combobox", { name: "Rechercher" });
    await user.type(search, "air");
    await waitFor(() => {
      expect(
        within(screen.getByRole("listbox")).getByRole("option", { selected: true }),
      ).toHaveTextContent("Airbus · AIR");
    });
    await user.keyboard("{Enter}");

    expect(await screen.findByRole("heading", { level: 1, name: /Airbus/ })).toBeInTheDocument();
  });

  it("se parcourt avec les flèches et annonce une recherche sans résultat", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers() });
    await renderAppAt("/dashboard");
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: /Rechercher dans Floorlight/ }));
    expect(screen.getByRole("status")).toHaveTextContent("Tapez un symbole");
    await user.type(screen.getByRole("combobox"), "o");
    await waitFor(() => {
      expect(within(screen.getByRole("listbox")).getAllByRole("option").length).toBeGreaterThan(1);
    });
    await user.keyboard("{ArrowDown}");
    expect(within(screen.getByRole("listbox")).getAllByRole("option")[1]).toHaveAttribute(
      "aria-selected",
      "true",
    );

    await user.type(screen.getByRole("combobox"), "introuvable");
    await waitFor(() => {
      // EXT-196 : la recherche couvre aussi pages, banques et crises, le message le dit
      expect(screen.getByRole("status")).toHaveTextContent("Rien ne correspond");
    });
  });

  it("dit quand un instrument est trouvé par son ISIN", async () => {
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers([AIRBUS]),
      "GET /api/v1/market/public/instruments/search": () =>
        jsonResponse(200, [
          {
            symbol: "MC",
            name: "LVMH",
            assetClass: "EQUITY",
            marketCode: "EURONEXT_PARIS",
            currency: "EUR",
            isin: "FR0000121014",
            matched: "ISIN",
          },
        ]),
    });
    await renderAppAt("/dashboard");
    const user = userEvent.setup();
    await screen.findByRole("button", { name: /Rechercher dans Floorlight/ });

    await user.keyboard("{Control>}k{/Control}");
    await user.type(screen.getByRole("combobox", { name: "Rechercher" }), "FR0000121014");

    expect(await screen.findByRole("option", { name: /LVMH · MC/ })).toHaveTextContent(
      "trouvé par son ISIN FR0000121014",
    );
  });

  it("n'est plus proposée sur les pages publiques (B2)", async () => {
    stubPlatform({
      "POST /api/v1/auth/refresh": () =>
        jsonResponse(401, { status: 401, code: "SESSION_EXPIRED" }),
    });
    await renderAppAt("/about");
    const user = userEvent.setup();
    await screen.findByRole("heading", { level: 1 });

    await user.keyboard("{Control>}k{/Control}");
    expect(
      screen.queryByRole("button", { name: /Rechercher dans Floorlight/ }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Rechercher" })).not.toBeInTheDocument();
  });

  it("n'est pas proposée sans la permission market:read", async () => {
    stubPlatform({ ...sessionHandlers(fakeAccount({ roles: [], permissions: [] })) });
    await renderAppAt("/profile");

    await screen.findByRole("heading", { level: 1, name: "Mon profil" });
    expect(
      screen.queryByRole("button", { name: /Rechercher dans Floorlight/ }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /marchés :/ })).not.toBeInTheDocument();
  });

  it("trouve aussi une place du monde par son pays et ouvre sa fiche (EXT-26)", async () => {
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...marketHandlers(),
      [PLACE_REGISTRY]: () =>
        jsonResponse(200, { places: [AMMAN], builtAt: "2026-11-07", sources: [] }),
      [`${PLACE_REGISTRY}/XAMM`]: () => jsonResponse(200, { place: AMMAN, market: null }),
    });
    await renderAppAt("/dashboard");
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: /Rechercher dans Floorlight/ }));
    await user.type(screen.getByRole("combobox"), "jordanie");
    const option = await within(screen.getByRole("listbox")).findByRole("option", {
      name: /Amman Stock Exchange · XAMM/,
    });
    expect(option).toHaveTextContent("Place de cotation · Jordanie");
    await user.click(option);

    expect(
      await screen.findByRole("heading", { level: 1, name: /Amman Stock Exchange/ }),
    ).toBeInTheDocument();
  });

  it("propose les pages que le rôle peut ouvrir, et seulement elles (EXT-196)", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers() });
    await renderAppAt("/dashboard");
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: /Rechercher dans Floorlight/ }));
    await user.type(screen.getByRole("combobox"), "portefeuilles");
    expect(
      await within(screen.getByRole("listbox")).findByRole("option", { name: /Portefeuilles/ }),
    ).toHaveTextContent("Page · Mon capital");
    await user.clear(screen.getByRole("combobox"));
    await user.type(screen.getByRole("combobox"), "stress testing");
    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent("Rien ne correspond");
    });
  });

  it("cherche aussi banques et crises pour l'analyste, lues seulement à l'ouverture (EXT-196)", async () => {
    const analyst = fakeAccount({
      roles: ["ANALYST"],
      permissions: ["market:read", "stress_test:run"],
    });
    const fetchSpy = stubPlatform({
      ...sessionHandlers(analyst),
      ...marketHandlers(),
      "GET /api/v1/risk-lab/banks": () =>
        jsonResponse(200, [
          {
            code: "TN-BIAT",
            name: "BIAT",
            bankType: "CONVENTIONAL",
            origin: "REPORTED",
            totalAssets: 24_996,
            baseYear: 2024,
            indicators: [],
          },
        ]),
      "GET /api/v1/risk-lab/crises": () =>
        jsonResponse(200, [
          {
            code: "BREXIT_2016",
            name: "Brexit",
            country: "Royaume-Uni",
            period: "Juin 2016 à 2018",
            summary: "",
            firstYear: 2016,
            lastYear: 2018,
          },
        ]),
    });
    await renderAppAt("/dashboard");
    const user = userEvent.setup();
    const reads = () =>
      fetchSpy.mock.calls.filter(([url]) => /risk-lab\/(banks|crises)$/.test(String(url)));

    await screen.findByRole("button", { name: /Rechercher dans Floorlight/ });
    expect(reads()).toHaveLength(0);
    await user.keyboard("{Control>}k{/Control}");
    await user.type(screen.getByRole("combobox"), "brexit");
    expect(
      await within(screen.getByRole("listbox")).findByRole("option", { name: /Brexit/ }),
    ).toHaveTextContent("Crise rejouée · Royaume-Uni · 2016");
    await user.clear(screen.getByRole("combobox"));
    await user.type(screen.getByRole("combobox"), "biat");
    expect(
      await within(screen.getByRole("listbox")).findByRole("option", { name: /BIAT/ }),
    ).toHaveTextContent("Banque · conventionnelle");
  });
});
