import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useSessionStore } from "@/shared/lib/session-store";
import { ANONYMOUS_HANDLERS, fakeAccount, sessionHandlers, stubPlatform } from "@/test/fake-api";
import type { FakeHandler } from "@/test/fake-api";
import { jsonResponse, renderAppAt } from "@/test/render";

const AUTHENTICATED = {
  status: "AUTHENTICATED",
  accessToken: "jeton-de-test",
  accessTokenExpiresAt: "2026-10-27T10:00:00Z",
  challengeToken: null,
};

async function fillAndSubmit(email: string, password: string) {
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText("Adresse e-mail"), email);
  await user.type(screen.getByLabelText("Mot de passe"), password);
  await user.click(screen.getByRole("button", { name: "Se connecter" }));
  return user;
}

describe("connexion (SEC-01)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("ouvre l'écran demandé avant la connexion", async () => {
    const session = sessionHandlers(fakeAccount());
    stubPlatform({
      ...ANONYMOUS_HANDLERS,
      "POST /api/v1/auth/login": () => jsonResponse(200, AUTHENTICATED),
      "GET /api/v1/me": session["GET /api/v1/me"],
      "GET /api/v1/me/preferences": session["GET /api/v1/me/preferences"],
    });
    await renderAppAt("/login?redirection=%2Fprofile");

    await fillAndSubmit("admin@floorlight.test", "les cours montent au printemps");

    expect(
      await screen.findByRole("heading", { level: 1, name: "Mon profil" }),
    ).toBeInTheDocument();
    expect(useSessionStore.getState().accessToken).toBe("jeton-de-test");
  });

  it("affiche le message du serveur et efface le mot de passe en cas d'échec", async () => {
    stubPlatform({
      ...ANONYMOUS_HANDLERS,
      "POST /api/v1/auth/login": () =>
        jsonResponse(401, {
          status: 401,
          code: "INVALID_CREDENTIALS",
          detail:
            "E-mail, mot de passe ou code incorrect. Après 5 échecs, le compte est verrouillé 15 minutes.",
        }),
    });
    await renderAppAt("/login");

    await fillAndSubmit("admin@floorlight.test", "mauvais mot de passe");

    expect(await screen.findByRole("alert")).toHaveTextContent("Après 5 échecs");
    expect(screen.getByLabelText("Mot de passe")).toHaveValue("");
    expect(useSessionStore.getState().status).toBe("anonymous");
  });

  it("demande ensuite le code de double authentification", async () => {
    const loginWithTotp = vi.fn<FakeHandler>(() => jsonResponse(200, AUTHENTICATED));
    const session = sessionHandlers(fakeAccount());
    stubPlatform({
      ...ANONYMOUS_HANDLERS,
      "POST /api/v1/auth/login": () =>
        jsonResponse(200, {
          status: "TOTP_REQUIRED",
          accessToken: null,
          accessTokenExpiresAt: null,
          challengeToken: "defi",
        }),
      "POST /api/v1/auth/login/totp": loginWithTotp,
      "GET /api/v1/me": session["GET /api/v1/me"],
      "GET /api/v1/me/preferences": session["GET /api/v1/me/preferences"],
    });
    await renderAppAt("/login");

    const user = await fillAndSubmit("admin@floorlight.test", "les cours montent au printemps");
    await user.type(await screen.findByLabelText("Code de vérification"), "123456");
    await user.click(screen.getByRole("button", { name: "Valider le code" }));

    expect(
      await screen.findByRole("heading", { level: 1, name: "Comment va mon portefeuille ?" }),
    ).toBeInTheDocument();
    expect(loginWithTotp).toHaveBeenCalledTimes(1);
  });

  it("propose de renvoyer le lien quand l'adresse n'est pas confirmée", async () => {
    const resend = vi.fn<FakeHandler>(() => jsonResponse(202, { message: "ok" }));
    stubPlatform({
      ...ANONYMOUS_HANDLERS,
      "POST /api/v1/auth/login": () =>
        jsonResponse(403, {
          status: 403,
          code: "EMAIL_NOT_VERIFIED",
          detail: "Confirmez d'abord votre adresse e-mail.",
        }),
      "POST /api/v1/auth/email-verification/resend": resend,
    });
    await renderAppAt("/login");

    const user = await fillAndSubmit("nouveau@floorlight.test", "les cours montent au printemps");
    await user.click(
      await screen.findByRole("button", { name: "Renvoyer le lien de confirmation" }),
    );

    expect(await screen.findByText("Nouveau lien envoyé")).toBeInTheDocument();
    await waitFor(() => {
      expect(resend).toHaveBeenCalledTimes(1);
    });
  });

  it("vérifie la saisie avant tout appel au serveur", async () => {
    const fetchSpy = stubPlatform(ANONYMOUS_HANDLERS);
    await renderAppAt("/login");
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Se connecter" }));

    expect(await screen.findByText("L'adresse e-mail est obligatoire.")).toBeInTheDocument();
    expect(fetchSpy.mock.calls.some(([url]) => url === "/api/v1/auth/login")).toBe(false);
  });
});
