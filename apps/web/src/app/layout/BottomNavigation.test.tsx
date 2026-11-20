import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { fakeAccount, sessionHandlers, stubPlatform, TRADER_PERMISSIONS } from "@/test/fake-api";
import { marketHandlers } from "@/test/fake-market";
import { renderAppAt } from "@/test/render";
import { simulatePhoneScreen, simulateWideScreen } from "@/test/screen-size";

import { primaryDestinations, visibleNavigation } from "../navigation";

describe("navigation d'un téléphone (décision du 04/11/2026)", () => {
  beforeEach(() => {
    simulatePhoneScreen();
  });
  afterEach(() => {
    simulateWideScreen();
    vi.unstubAllGlobals();
  });

  it("met quatre écrans sous le pouce dans le dock, « Plus » et la recherche (EXT-89)", async () => {
    stubPlatform({
      ...sessionHandlers(fakeAccount({ permissions: TRADER_PERMISSIONS })),
      ...marketHandlers(),
    });
    await renderAppAt("/markets");
    const user = userEvent.setup();

    const nav = await screen.findByRole("navigation", { name: "Navigation principale" });
    expect(
      within(nav)
        .getAllByRole("link")
        .map((link) => link.getAttribute("href")),
    ).toEqual(["/dashboard", "/markets", "/trade", "/portfolios"]);
    expect(within(nav).getByRole("link", { name: "Marchés" })).toHaveAttribute(
      "aria-current",
      "page",
    );

    expect(
      within(nav).getByRole("button", { name: "Rechercher dans Floorlight" }),
    ).toBeInTheDocument();
    await user.click(within(nav).getByRole("button", { name: "Plus de rubriques" }));
    const sheet = await screen.findByRole("dialog", { name: "Toutes les rubriques" });
    const academy = within(sheet).getByRole("link", { name: "Académie" });
    expect(academy).toHaveAttribute("href", "/academy");
    await user.click(within(sheet).getByRole("link", { name: "Trader" }));
    expect(screen.queryByRole("dialog", { name: "Toutes les rubriques" })).not.toBeInTheDocument();
  });

  it("un rôle sans portefeuille garde quatre destinations, celles qu'il a le droit de voir", () => {
    const groups = visibleNavigation((permission) => permission === "market:read");

    const paths = primaryDestinations(groups).map((screen) => screen.path);

    expect(paths).toHaveLength(Math.min(4, groups.flatMap((group) => group.screens).length));
    expect(paths).not.toContain("/portfolios");
    expect(paths).toContain("/markets");
  });
});
