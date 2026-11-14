import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { leaveForProvider } from "@/shared/lib/leave-for-provider";
import { useSessionStore } from "@/shared/lib/session-store";
import {
  ANONYMOUS_HANDLERS,
  fakeAccount,
  sentJson,
  sessionHandlers,
  stubPlatform,
} from "@/test/fake-api";
import type { FakeHandler } from "@/test/fake-api";
import { jsonResponse, renderAppAt } from "@/test/render";

vi.mock("@/shared/lib/leave-for-provider", () => ({ leaveForProvider: vi.fn() }));

const PROVIDERS = [
  { code: "google", label: "Google", isEnabled: false },
  { code: "microsoft", label: "Microsoft", isEnabled: false },
  { code: "facebook", label: "Facebook", isEnabled: false },
  { code: "x", label: "X", isEnabled: false },
  { code: "test", label: "Fournisseur de test", isEnabled: true },
];
const FOUR_BUTTONS = [
  "Continuer avec Google",
  "Continuer avec Microsoft",
  "Continuer avec Facebook",
  "Continuer avec X",
];
const AUTHENTICATED = {
  status: "AUTHENTICATED",
  accessToken: "jeton-social",
  accessTokenExpiresAt: "2026-11-09T10:00:00Z",
  challengeToken: null,
};

/** Le navigateur revient du fournisseur sur cette adresse (le fragment n'atteint pas le serveur). */
function returnFromProvider(fragment: string) {
  window.history.replaceState(null, "", `/auth/social#${fragment}`);
}

/** Les réponses dont l'écran ouvert après la connexion a besoin. */
function signedInScreens(): Record<string, FakeHandler> {
  const session = sessionHandlers(fakeAccount());
  return {
    "GET /api/v1/me": session["GET /api/v1/me"],
    "GET /api/v1/me/preferences": session["GET /api/v1/me/preferences"],
  };
}

describe("connexion avec un fournisseur (EXT-50)", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.mocked(leaveForProvider).mockClear();
    window.history.replaceState(null, "", "/");
  });

  it("propose chaque fournisseur configuré et part chez lui en gardant l'écran demandé", async () => {
    const start = vi.fn<FakeHandler>(() =>
      jsonResponse(200, { authorizationUrl: "http://localhost:9400/authorize?state=abc" }),
    );
    stubPlatform({
      ...ANONYMOUS_HANDLERS,
      "GET /api/v1/auth/oidc/providers": () => jsonResponse(200, PROVIDERS),
      "POST /api/v1/auth/oidc/test/start": start,
    });
    await renderAppAt("/login?redirection=%2Fprofile");
    const user = userEvent.setup();

    await user.click(
      await screen.findByRole("button", { name: "Continuer avec Fournisseur de test" }),
    );

    await waitFor(() => {
      expect(leaveForProvider).toHaveBeenCalledWith("http://localhost:9400/authorize?state=abc");
    });
    expect(window.sessionStorage.getItem("floorlight.social-redirection")).toBe("/profile");
    // L'adresse de la page part avec la demande : le retour se fait sur le site ou son tunnel (ADR-075)
    const sent = new Headers(start.mock.calls[0]?.[0]?.headers);
    expect(sent.get("X-Floorlight-Page-Origin")).toBe(window.location.origin);
  });

  it("montre les boutons dès le premier affichage : la page ne se décale pas ensuite", async () => {
    let answer: () => void = () => undefined;
    const isAnswered = new Promise<void>((resolve) => {
      answer = resolve;
    });
    stubPlatform({
      ...ANONYMOUS_HANDLERS,
      "GET /api/v1/auth/oidc/providers": async () => {
        await isAnswered;
        return jsonResponse(200, PROVIDERS);
      },
    });
    // La liste arrive un peu après le code de la page, comme sur un vrai réseau
    setTimeout(answer, 100);
    await renderAppAt("/login");

    await screen.findByRole("heading", { level: 1, name: "Se connecter" });
    expect(
      screen.getByRole("button", { name: "Continuer avec Fournisseur de test" }),
    ).toBeInTheDocument();
  });

  it("Google, Microsoft, Facebook et X restent visibles ; sans clés, le bouton le dit au lieu de partir (EXT-95)", async () => {
    const start = vi.fn<FakeHandler>(() => jsonResponse(200, { authorizationUrl: "x" }));
    stubPlatform({
      ...ANONYMOUS_HANDLERS,
      "GET /api/v1/auth/oidc/providers": () => jsonResponse(200, PROVIDERS.slice(0, 4)),
      "POST /api/v1/auth/oidc/facebook/start": start,
    });
    await renderAppAt("/register");
    const user = userEvent.setup();

    const region = await screen.findByRole("region", { name: "Se connecter avec un fournisseur" });
    for (const name of FOUR_BUTTONS) {
      const button = screen.getByRole("button", { name });
      expect(button).toBeVisible();
      // Le logo seul, en couleur (ADR-077) : un logo, aucun texte écrit, 44 px ; le nom est son nom accessible
      expect(button.querySelectorAll("svg, img")).toHaveLength(1);
      expect(button).toHaveTextContent(/^$/);
      expect(button).toHaveClass("size-11");
    }
    // L'infobulle donne le nom au clavier aussi
    await user.tab();
    while (
      document.activeElement?.getAttribute("aria-label")?.startsWith("Continuer avec") !== true
    ) {
      await user.tab();
    }
    expect(await screen.findByRole("tooltip")).toHaveTextContent(/^Continuer avec /);
    await user.click(screen.getByRole("button", { name: "Continuer avec Facebook" }));

    expect(region.querySelector("[role='status']")).toHaveTextContent(
      "Facebook : Ce fournisseur n'est pas encore activé.",
    );
    expect(start).not.toHaveBeenCalled();
    expect(leaveForProvider).not.toHaveBeenCalled();
  });

  it("sans réponse de la liste, les quatre boutons restent là (EXT-95)", async () => {
    stubPlatform({
      ...ANONYMOUS_HANDLERS,
      "GET /api/v1/auth/oidc/providers": () =>
        jsonResponse(503, { status: 503, code: "UNAVAILABLE", detail: "Indisponible" }),
    });
    await renderAppAt("/login");

    await screen.findByRole("heading", { level: 1, name: "Se connecter" });
    for (const name of FOUR_BUTTONS) {
      expect(screen.getByRole("button", { name })).toBeVisible();
    }
  });

  it("sans adresse du fournisseur, la personne saisit la sienne, confirmée par un lien (EXT-95)", async () => {
    const provide = vi.fn<FakeHandler>(() =>
      jsonResponse(200, { outcome: "account-pending", emailHint: null, ticket: null }),
    );
    stubPlatform({ ...ANONYMOUS_HANDLERS, "POST /api/v1/auth/oidc/email": provide });
    returnFromProvider("outcome=email-needed&request=demande-123");
    await renderAppAt("/auth/social");
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText("Adresse e-mail"), "joueur@exemple.test");
    await user.click(screen.getByRole("button", { name: "Recevoir le lien" }));

    expect(await screen.findByText("Compte créé : confirmez votre adresse")).toBeVisible();
    expect(sentJson(provide.mock.calls[0]?.[0])).toEqual({
      request: "demande-123",
      email: "joueur@exemple.test",
    });
    expect(screen.queryByText("Retour incomplet")).toBeNull();
  });

  it("échange le ticket du retour, ouvre la session puis l'écran demandé", async () => {
    const complete = vi.fn<FakeHandler>(() => jsonResponse(200, AUTHENTICATED));
    stubPlatform({
      ...ANONYMOUS_HANDLERS,
      ...signedInScreens(),
      "POST /api/v1/auth/oidc/complete": complete,
    });
    window.sessionStorage.setItem("floorlight.social-redirection", "/profile");
    returnFromProvider("ticket=ticket-unique");
    await renderAppAt("/auth/social");

    expect(
      await screen.findByRole("heading", { level: 1, name: "Mon profil" }),
    ).toBeInTheDocument();
    expect(sentJson(complete.mock.calls[0]?.[0])).toEqual({ ticket: "ticket-unique" });
    expect(complete).toHaveBeenCalledTimes(1);
    expect(useSessionStore.getState().accessToken).toBe("jeton-social");
    // Le ticket ne reste ni dans la barre d'adresse ni dans l'historique
    expect(window.location.hash).toBe("");
  });

  it("demande le code de double authentification quand le compte l'a activée", async () => {
    const loginWithTotp = vi.fn<FakeHandler>(() => jsonResponse(200, AUTHENTICATED));
    stubPlatform({
      ...ANONYMOUS_HANDLERS,
      ...signedInScreens(),
      "POST /api/v1/auth/oidc/complete": () =>
        jsonResponse(200, {
          status: "TOTP_REQUIRED",
          accessToken: null,
          accessTokenExpiresAt: null,
          challengeToken: "defi-social",
        }),
      "POST /api/v1/auth/login/totp": loginWithTotp,
    });
    window.sessionStorage.setItem("floorlight.social-redirection", "/profile");
    returnFromProvider("ticket=ticket-unique");
    await renderAppAt("/auth/social");
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText("Code de vérification"), "123456");
    await user.click(screen.getByRole("button", { name: "Valider le code" }));

    expect(
      await screen.findByRole("heading", { level: 1, name: "Mon profil" }),
    ).toBeInTheDocument();
    expect(sentJson(loginWithTotp.mock.calls[0]?.[0])).toEqual({
      challengeToken: "defi-social",
      code: "123456",
    });
  });

  it("annonce une liaison à confirmer par e-mail, sans ouvrir de session", async () => {
    const complete = vi.fn<FakeHandler>(() => jsonResponse(200, AUTHENTICATED));
    stubPlatform({ ...ANONYMOUS_HANDLERS, "POST /api/v1/auth/oidc/complete": complete });
    returnFromProvider("outcome=link-pending&email=j***%40exemple.test");
    await renderAppAt("/auth/social");

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Un lien vient de partir à l'adresse de votre compte (j***@exemple.test)",
    );
    expect(complete).not.toHaveBeenCalled();
    expect(useSessionStore.getState().status).toBe("anonymous");
  });

  it("explique un refus par son code", async () => {
    stubPlatform(ANONYMOUS_HANDLERS);
    returnFromProvider("outcome=failed&code=OTHER_BROWSER");
    await renderAppAt("/auth/social");

    expect(await screen.findByRole("alert")).toHaveTextContent("Autre navigateur");
  });

  it("affiche le refus d'un ticket expiré", async () => {
    stubPlatform({
      ...ANONYMOUS_HANDLERS,
      "POST /api/v1/auth/oidc/complete": () =>
        jsonResponse(400, {
          status: 400,
          code: "INVALID_TOKEN",
          detail: "Ce lien n'est plus valable. Demandez-en un nouveau.",
        }),
    });
    returnFromProvider("ticket=perime");
    await renderAppAt("/auth/social");

    expect(await screen.findByRole("alert")).toHaveTextContent("Ce lien n'est plus valable");
    expect(useSessionStore.getState().status).toBe("anonymous");
  });
});

describe("liens reçus par e-mail (EXT-50, EXT-52)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    window.history.replaceState(null, "", "/");
  });

  it("confirme une liaison dès l'ouverture du lien", async () => {
    const confirm = vi.fn<FakeHandler>(() => new Response(null, { status: 204 }));
    stubPlatform({ ...ANONYMOUS_HANDLERS, "POST /api/v1/auth/oidc/links/confirm": confirm });
    window.history.replaceState(null, "", "/link-account#token=jeton-liaison");
    await renderAppAt("/link-account");

    expect(await screen.findByText("Compte relié")).toBeInTheDocument();
    expect(sentJson(confirm.mock.calls[0]?.[0])).toEqual({ token: "jeton-liaison" });
    expect(confirm).toHaveBeenCalledTimes(1);
  });

  it("refuse un lien de liaison déjà utilisé", async () => {
    stubPlatform({
      ...ANONYMOUS_HANDLERS,
      "POST /api/v1/auth/oidc/links/confirm": () =>
        jsonResponse(400, {
          status: 400,
          code: "INVALID_TOKEN",
          detail: "Ce lien n'est plus valable. Demandez-en un nouveau.",
        }),
    });
    window.history.replaceState(null, "", "/link-account#token=deja-utilise");
    await renderAppAt("/link-account");

    expect(await screen.findByRole("alert")).toHaveTextContent("Ce lien n'est plus valable");
  });

  it("confirme une nouvelle adresse dès l'ouverture du lien", async () => {
    const confirm = vi.fn<FakeHandler>(() => new Response(null, { status: 204 }));
    stubPlatform({ ...ANONYMOUS_HANDLERS, "POST /api/v1/auth/email-change/confirm": confirm });
    window.history.replaceState(null, "", "/confirm-email-change#token=jeton-adresse");
    await renderAppAt("/confirm-email-change");

    expect(await screen.findByText("Adresse modifiée")).toBeInTheDocument();
    expect(sentJson(confirm.mock.calls[0]?.[0])).toEqual({ token: "jeton-adresse" });
  });
});
