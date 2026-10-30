import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { fakeAccount, sessionHandlers, stubPlatform, TRADER_PERMISSIONS } from "@/test/fake-api";
import { fakeEquityProfile, fakeInstrumentDetail, marketHandlers } from "@/test/fake-market";
import { renderAppAt } from "@/test/render";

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
    expect(
      within(screen.getByRole("listbox")).getByRole("option", { selected: true }),
    ).toHaveTextContent("Airbus · AIR");
    await user.keyboard("{Enter}");

    expect(await screen.findByRole("heading", { level: 1, name: /Airbus/ })).toBeInTheDocument();
  });

  it("se parcourt avec les flèches et annonce une recherche sans résultat", async () => {
    stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers() });
    await renderAppAt("/dashboard");
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: /Rechercher un actif/ }));
    await user.keyboard("{ArrowDown}");
    const options = within(screen.getByRole("listbox")).getAllByRole("option");
    expect(options[1]).toHaveAttribute("aria-selected", "true");

    await user.type(screen.getByRole("combobox"), "introuvable");
    expect(screen.getByRole("status")).toHaveTextContent("Aucun instrument ne correspond");
  });

  it("n'est pas proposée sans la permission market:read", async () => {
    stubPlatform({ ...sessionHandlers(fakeAccount({ roles: [], permissions: [] })) });
    await renderAppAt("/profile");

    await screen.findByRole("heading", { level: 1, name: "Mon profil" });
    expect(screen.queryByRole("button", { name: /Rechercher un actif/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Marchés :/ })).not.toBeInTheDocument();
  });
});
