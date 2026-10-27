import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ANONYMOUS_HANDLERS,
  fakeAccount,
  sessionHandlers,
  stubPlatform,
  TRADER_PERMISSIONS,
} from "@/test/fake-api";
import { renderAppAt } from "@/test/render";

/**
 * Ce que l'interface montre selon la session et les permissions (SEC-02). Elle ne fait que masquer :
 * les refus réels sont prononcés par le serveur (tests d'AccessControlMatrixIntegrationTest).
 */
describe("accès aux écrans selon la session et les permissions", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renvoie un visiteur sans session vers la connexion, en gardant l'écran demandé", async () => {
    stubPlatform(ANONYMOUS_HANDLERS);

    renderAppAt("/admin/users");

    expect(await screen.findByRole("heading", { level: 1, name: "Connexion" })).toBeInTheDocument();
    expect(
      screen.queryByRole("navigation", { name: "Navigation principale" }),
    ).not.toBeInTheDocument();
  });

  it("ne propose à un trader ni l'administration ni le Risk Lab", async () => {
    stubPlatform(
      sessionHandlers(
        fakeAccount({ roles: ["TRADER"], accountType: "CLIENT", permissions: TRADER_PERMISSIONS }),
      ),
    );

    renderAppAt("/dashboard");

    const sidebar = await screen.findByRole("navigation", { name: "Navigation principale" });
    expect(await within(sidebar).findByRole("link", { name: "Trader" })).toBeInTheDocument();
    expect(within(sidebar).queryByText("Administration")).not.toBeInTheDocument();
    expect(within(sidebar).queryByText("Risk Lab")).not.toBeInTheDocument();
    expect(
      within(sidebar).queryByRole("link", { name: "Journal d'audit" }),
    ).not.toBeInTheDocument();
  });

  it("montre à un formateur seulement les écrans d'administration de la formation", async () => {
    stubPlatform(
      sessionHandlers(
        fakeAccount({
          roles: ["INSTRUCTOR"],
          permissions: [
            "market:read",
            "academy:learn",
            "learning_content:manage",
            "market_scenario:manage",
          ],
        }),
      ),
    );

    renderAppAt("/dashboard");

    const sidebar = await screen.findByRole("navigation", { name: "Navigation principale" });
    expect(
      await within(sidebar).findByRole("link", { name: "Contenus pédagogiques" }),
    ).toBeInTheDocument();
    expect(within(sidebar).getByRole("link", { name: "Scénarios de marché" })).toBeInTheDocument();
    expect(
      within(sidebar).queryByRole("link", { name: "Utilisateurs & rôles" }),
    ).not.toBeInTheDocument();
  });

  it("explique à un trader qu'un écran réservé ne lui est pas accessible", async () => {
    stubPlatform(
      sessionHandlers(
        fakeAccount({ roles: ["TRADER"], accountType: "CLIENT", permissions: TRADER_PERMISSIONS }),
      ),
    );

    renderAppAt("/admin/audit-log");

    expect(await screen.findByText("Accès réservé")).toBeInTheDocument();
    expect(screen.getByText(/audit:read/)).toBeInTheDocument();
  });
});
