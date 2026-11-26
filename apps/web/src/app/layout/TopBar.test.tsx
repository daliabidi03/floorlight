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

  it("dit où l'on est : la rubrique, puis la page, marquée comme courante (EXT-236-R2)", async () => {
    const header = await topBar(TRADER_PERMISSIONS);

    const location = within(header).getByRole("navigation", { name: "Emplacement" });
    expect(location).toHaveTextContent("Mon capital/Historique");
    expect(within(location).getByText("Historique")).toHaveAttribute("aria-current", "page");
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

  it("montre le nom et le rôle dans le composant du compte, et la recherche globale (EXT-196, EXT-236-R2)", async () => {
    const header = await topBar(TRADER_PERMISSIONS);

    const account = within(header).getByRole("button", { name: /^Mon compte/ });
    // Le rôle est dans le composant du profil (image 5) : le nom du bouton contient tout son texte
    // visible, dans l'ordre (WCAG 2.5.3)
    expect(account).toHaveTextContent("Apprenant");
    expect(account).toHaveAccessibleName(/^Mon compte : .+, Apprenant$/);
    expect(
      within(header).getByRole("button", { name: "Rechercher dans Floorlight" }),
    ).toBeVisible();
  });
});
