import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { fakeAccount, sessionHandlers, stubPlatform, TRADER_PERMISSIONS } from "@/test/fake-api";
import { marketHandlers, quoteHandlers } from "@/test/fake-market";
import { jsonResponse, renderAppAt } from "@/test/render";

/** Un écran léger du simulateur : l'historique, sans transaction. */
const EMPTY_HISTORY = {
  "GET /api/v1/portfolios": () => jsonResponse(200, []),
  "GET /api/v1/executions": () =>
    jsonResponse(200, { items: [], page: 0, size: 25, totalCount: 0 }),
};

async function topBar(permissions: string[]) {
  stubPlatform({
    ...sessionHandlers(fakeAccount({ roles: ["TRADER"], permissions })),
    ...marketHandlers(),
    ...quoteHandlers(),
    ...EMPTY_HISTORY,
  });
  await renderAppAt("/transactions");
  // La recherche est dans la barre latérale (EXT-89) : la cloche est dans la barre du haut
  const bell = await screen.findByRole("button", { name: /Notifications/ });
  const header = bell.closest("header");
  if (header === null) throw new Error("barre du haut absente");
  return header;
}

describe("barre du haut (docs/02 §7, EXT-68)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("propose « Passer un ordre » en pilule à qui peut passer un ordre", async () => {
    const header = await topBar(TRADER_PERMISSIONS);

    expect(within(header).getByRole("link", { name: "Passer un ordre" })).toHaveAttribute(
      "href",
      "/trade",
    );
  });

  it("ne le propose pas à un compte qui ne peut pas passer d'ordre", async () => {
    const header = await topBar(
      TRADER_PERMISSIONS.filter((permission) => permission !== "order:place"),
    );

    expect(within(header).queryByRole("link", { name: "Passer un ordre" })).not.toBeInTheDocument();
  });

  it("montre le rôle à côté du compte, hors de son bouton, et la recherche globale (EXT-196)", async () => {
    const header = await topBar(TRADER_PERMISSIONS);

    const account = within(header).getByRole("button", { name: /^Mon compte/ });
    // Le nom du bouton reste son texte visible : le badge du rôle n'y entre pas (WCAG 2.5.3)
    expect(account).not.toHaveTextContent("Trader");
    expect(within(header).getByText("Trader", { selector: "span" })).toBeInTheDocument();
    expect(
      within(header).getByRole("button", { name: "Rechercher dans Floorlight" }),
    ).toBeVisible();
  });
});
