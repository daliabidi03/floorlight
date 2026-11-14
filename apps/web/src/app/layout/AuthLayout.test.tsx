import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { stubPlatform } from "@/test/fake-api";
import { jsonResponse, renderAppAt } from "@/test/render";

describe("connexion : une page fixe devant la vidéo (EXT-67, EXT-94)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("pose le formulaire sur un panneau devant la vidéo en plein écran, sans pied de page", async () => {
    stubPlatform({ "GET /api/v1/auth/oidc/providers": () => jsonResponse(200, []) });
    const { container } = await renderAppAt("/login");

    const title = await screen.findByRole("heading", { level: 1, name: "Se connecter" });
    expect(title.closest(".auth-panel")).not.toBeNull();
    // Fixe et sans pied de page : aucune zone « contentinfo »
    expect(screen.queryByRole("contentinfo")).not.toBeInTheDocument();
    expect(container.querySelector(".auth-stage")).toHaveClass(
      "fixed",
      "inset-0",
      "overflow-hidden",
    );
    // L'image fixe d'abord, en fond de toute la page
    expect(
      container.querySelector('.auth-video img[src="/media/auth/marche-poster-960.webp"]'),
    ).not.toBeNull();
    // Les deux phrases retirées le 13/11/2026 : le crédit reste dans Sources
    expect(screen.queryByText(/Vidéo d'ambiance/)).toBeNull();
    expect(screen.queryByText(/Tima Miroshnichenko/)).toBeNull();
    expect(screen.queryByText(/Prix réels de sources publiques ou simulés/)).toBeNull();
    // « Mot de passe oublié ? », sous le mot de passe, toujours visible (EXT-96)
    expect(screen.getByRole("link", { name: "Mot de passe oublié ?" })).toHaveAttribute(
      "href",
      "/forgot-password",
    );
  });

  it("l'inscription partage le même écran", async () => {
    stubPlatform({ "GET /api/v1/auth/oidc/providers": () => jsonResponse(200, []) });
    await renderAppAt("/register");

    expect(await screen.findByRole("heading", { level: 1 })).toBeVisible();
    expect(screen.queryByRole("contentinfo")).not.toBeInTheDocument();
  });
});
