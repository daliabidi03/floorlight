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

describe("Recherche d'actif Ctrl+K (docs/02 §7)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("s'ouvre avec Ctrl+K depuis n'importe quel écran et ouvre la fiche choisie au clavier", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers([AIRBUS]) });
    await renderAppAt("/dashboard");
    const user = userEvent.setup();
    await screen.findByRole("button", { name: /Rechercher un actif/ });

    await user.keyboard("{Control>}k{/Control}");
    const search = screen.getByRole("combobox", { name: "Rechercher un actif" });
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

    await user.click(await screen.findByRole("button", { name: /Rechercher un actif/ }));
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
      expect(screen.getByRole("status")).toHaveTextContent("Aucun instrument ne correspond");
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
    await screen.findByRole("button", { name: /Rechercher un actif/ });

    await user.keyboard("{Control>}k{/Control}");
    await user.type(screen.getByRole("combobox", { name: "Rechercher un actif" }), "FR0000121014");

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
    expect(screen.queryByRole("button", { name: /Rechercher un actif/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Rechercher un actif" })).not.toBeInTheDocument();
  });

  it("n'est pas proposée sans la permission market:read", async () => {
    stubPlatform({ ...sessionHandlers(fakeAccount({ roles: [], permissions: [] })) });
    await renderAppAt("/profile");

    await screen.findByRole("heading", { level: 1, name: "Mon profil" });
    expect(screen.queryByRole("button", { name: /Rechercher un actif/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Marchés :/ })).not.toBeInTheDocument();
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

    await user.click(await screen.findByRole("button", { name: /Rechercher un actif/ }));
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
});
