import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ANONYMOUS_HANDLERS,
  fakeAccount,
  sessionHandlers,
  stubPlatform,
  TRADER_PERMISSIONS,
} from "@/test/fake-api";
import { jsonResponse, renderAppAt } from "@/test/render";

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

    await renderAppAt("/admin/users");

    expect(
      await screen.findByRole("heading", { level: 1, name: "Se connecter" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("navigation", { name: "Navigation principale" }),
    ).not.toBeInTheDocument();
  });

  it("dit à un visiteur pourquoi un ordre demande un compte (ADR-029 D1)", async () => {
    stubPlatform(ANONYMOUS_HANDLERS);

    await renderAppAt("/trade");

    expect(
      await screen.findByRole("heading", { level: 1, name: "Se connecter" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Passer un ordre demande un compte : votre portefeuille virtuel et vos ordres vous appartiennent.",
      ),
    ).toBeInTheDocument();
  });

  it("ne propose à un trader ni l'administration ni les outils du Risk Lab, seulement sa lecture", async () => {
    stubPlatform(
      sessionHandlers(
        fakeAccount({ roles: ["TRADER"], accountType: "CLIENT", permissions: TRADER_PERMISSIONS }),
      ),
    );

    await renderAppAt("/dashboard");

    const sidebar = await screen.findByRole("navigation", { name: "Navigation principale" });
    expect(await within(sidebar).findByRole("link", { name: "Trader" })).toBeInTheDocument();
    expect(within(sidebar).queryByText("Administration")).not.toBeInTheDocument();
    // Du Risk Lab, il ne lit que les stress tests publiés (EXT-138, ADR-089)
    expect(within(sidebar).getByRole("link", { name: "Stress tests publiés" })).toBeInTheDocument();
    expect(within(sidebar).queryByRole("link", { name: "Stress testing" })).not.toBeInTheDocument();
    expect(within(sidebar).queryByRole("link", { name: "Actuariat" })).not.toBeInTheDocument();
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

    await renderAppAt("/dashboard");

    const sidebar = await screen.findByRole("navigation", { name: "Navigation principale" });
    expect(
      await within(sidebar).findByRole("link", { name: "Contenus pédagogiques" }),
    ).toBeInTheDocument();
    expect(within(sidebar).getByRole("link", { name: "Scénarios de marché" })).toBeInTheDocument();
    expect(
      within(sidebar).queryByRole("link", { name: "Utilisateurs et rôles" }),
    ).not.toBeInTheDocument();
  });

  it("explique à un trader qu'un écran réservé ne lui est pas accessible", async () => {
    stubPlatform(
      sessionHandlers(
        fakeAccount({ roles: ["TRADER"], accountType: "CLIENT", permissions: TRADER_PERMISSIONS }),
      ),
    );

    await renderAppAt("/admin/audit-log");

    expect(
      await screen.findByRole("heading", { level: 1, name: "Accès non autorisé" }),
    ).toBeInTheDocument();
    // En français simple : jamais le code technique de la permission (écart G1, EXT-121)
    expect(screen.queryByText(/audit:read/)).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Retour à mon tableau de bord" })).toHaveAttribute(
      "href",
      "/dashboard",
    );
  });

  it("explique un profil impossible à lire, et le relit sur demande, au lieu de charger sans fin", async () => {
    // Défaut constaté sur la plateforme réelle : « Trop de requêtes » (429) sur /api/v1/me
    // laissait l'écran protégé en chargement, sans message ni bouton
    const account = fakeAccount({ permissions: TRADER_PERMISSIONS });
    let isRateLimited = true;
    stubPlatform({
      ...sessionHandlers(account),
      "GET /api/v1/me": () =>
        isRateLimited
          ? jsonResponse(429, {
              status: 429,
              code: "RATE_LIMITED",
              detail: "Trop de requêtes : patientez un instant avant de réessayer.",
            })
          : jsonResponse(200, account),
    });

    await renderAppAt("/markets");

    const alert = await screen.findByRole("alert");
    expect(within(alert).getByText(/Trop de requêtes/)).toBeInTheDocument();
    isRateLimited = false;
    await userEvent.click(within(alert).getByRole("button", { name: "Réessayer" }));
    expect(
      await screen.findByRole("heading", { level: 1, name: "Les marchés" }),
    ).toBeInTheDocument();
  });
});
