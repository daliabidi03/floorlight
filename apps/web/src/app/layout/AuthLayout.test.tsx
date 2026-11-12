import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { stubPlatform } from "@/test/fake-api";
import { jsonResponse, renderAppAt } from "@/test/render";

describe("connexion en écran partagé (EXT-67)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("montre le formulaire à côté de la vidéo créditée, sans pied de page", async () => {
    stubPlatform({ "GET /api/v1/auth/oidc/providers": () => jsonResponse(200, []) });
    const { container } = await renderAppAt("/login");

    expect(await screen.findByRole("heading", { level: 1, name: "Se connecter" })).toBeVisible();
    // Fixe et sans pied de page : aucune zone « contentinfo »
    expect(screen.queryByRole("contentinfo")).not.toBeInTheDocument();
    // L'image fixe d'abord, la vidéo créditée sur sa page Pexels
    expect(container.querySelector('img[src="/media/auth/marche-poster-960.webp"]')).not.toBeNull();
    expect(
      screen.getByRole("link", { name: "Tima Miroshnichenko, Pexels", hidden: true }),
    ).toHaveAttribute("href", "https://www.pexels.com/video/financial-market-7579577/");
    // L'avertissement reste visible (NFR-10)
    expect(screen.getByRole("note")).toBeInTheDocument();
  });

  it("l'inscription partage le même écran", async () => {
    stubPlatform({ "GET /api/v1/auth/oidc/providers": () => jsonResponse(200, []) });
    await renderAppAt("/register");

    expect(await screen.findByRole("heading", { level: 1 })).toBeVisible();
    expect(screen.queryByRole("contentinfo")).not.toBeInTheDocument();
  });
});
