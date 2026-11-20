import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { type FakeHandler, fakeAccount, sessionHandlers, stubPlatform } from "@/test/fake-api";
import { renderAppAt } from "@/test/render";

describe("Menu du compte (SEC-01)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("dit à un client de démonstration que son compte en est un (ADR-017)", async () => {
    const demo = fakeAccount({
      displayName: "Démo Actif 003",
      accountType: "CLIENT",
      roles: ["TRADER"],
      isDemo: true,
    });
    stubPlatform({ ...sessionHandlers(demo) });
    await renderAppAt("/profile");
    const user = userEvent.setup();

    await user.click(
      await screen.findByRole("button", { name: "Mon compte : Démo Actif 003 Trader" }),
    );

    expect(screen.getByRole("dialog")).toHaveTextContent("Démonstration");
  });

  it("dit qu'un compte de task seed arrive avec des exemples, étiquetés « Exemple » (EXT-29)", async () => {
    stubPlatform({ ...sessionHandlers(fakeAccount({ isExampleAccount: true })) });
    await renderAppAt("/profile");
    const user = userEvent.setup();

    await user.click(
      await screen.findByRole("button", { name: "Mon compte : Admin (démo) Administrateur" }),
    );

    const menu = screen.getByRole("dialog");
    expect(menu).toHaveTextContent("Exemple");
    expect(menu).toHaveTextContent("il arrive avec des exemples créés par la plateforme");
  });

  it("déconnecte et affiche la connexion, sans redirection vers l'écran quitté", async () => {
    const logout = vi.fn<FakeHandler>(() => new Response(null, { status: 204 }));
    stubPlatform({ ...sessionHandlers(fakeAccount()), "POST /api/v1/auth/logout": logout });
    const { router } = await renderAppAt("/profile");
    const user = userEvent.setup();

    await user.click(
      await screen.findByRole("button", { name: "Mon compte : Admin (démo) Administrateur" }),
    );
    await user.click(screen.getByRole("button", { name: "Se déconnecter" }));

    expect(
      await screen.findByRole("heading", { level: 1, name: "Se connecter" }),
    ).toBeInTheDocument();
    expect(logout).toHaveBeenCalledTimes(1);
    // La garde de /profile ne doit pas réagir à une déconnexion voulue (/login?redirection=…).
    expect(router.state.location.pathname).toBe("/login");
    expect(router.state.location.search).toBe("");
  });

  it("après la déconnexion, l'écran quitté ne relit plus rien : aucune requête sans session", async () => {
    // Constaté en CI le 04/11/2026 : l'éditeur d'une leçon relisait ses données juste après la
    // déconnexion, sans jeton ; le serveur répondait 401 dans la console du navigateur
    const fetchSpy = stubPlatform({
      ...sessionHandlers(fakeAccount()),
      "POST /api/v1/auth/logout": () => new Response(null, { status: 204 }),
    });
    await renderAppAt("/profile");
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole("button", { name: "Mon compte : Admin (démo) Administrateur" }),
    );
    await user.click(screen.getByRole("button", { name: "Se déconnecter" }));
    await screen.findByRole("heading", { level: 1, name: "Se connecter" });

    const calls = fetchSpy.mock.calls.map(([input]) => new URL(input, "http://localhost").pathname);
    const afterLogout = calls.slice(calls.lastIndexOf("/api/v1/auth/logout") + 1);
    expect(afterLogout.filter((path) => path.startsWith("/api/v1/me"))).toEqual([]);
  });

  it("renvoie à la connexion si l'on revient ensuite sur un écran protégé", async () => {
    stubPlatform({
      ...sessionHandlers(fakeAccount()),
      "POST /api/v1/auth/logout": () => new Response(null, { status: 204 }),
    });
    const { router } = await renderAppAt("/profile");
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole("button", { name: "Mon compte : Admin (démo) Administrateur" }),
    );
    await user.click(screen.getByRole("button", { name: "Se déconnecter" }));
    await screen.findByRole("heading", { level: 1, name: "Se connecter" });

    await act(() => router.navigate("/profile"));

    expect(router.state.location.pathname).toBe("/login");
    expect(router.state.location.search).toBe("?redirection=%2Fprofile");
  });
});
