import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { leaveForProvider } from "@/shared/lib/leave-for-provider";
import { fakeAccount, sentJson, sessionHandlers, stubPlatform } from "@/test/fake-api";
import type { FakeHandler } from "@/test/fake-api";
import { jsonResponse, renderAppAt } from "@/test/render";

vi.mock("@/shared/lib/leave-for-provider", () => ({ leaveForProvider: vi.fn() }));
// jsdom ne dessine pas dans un canvas : le QR code de la double authentification est remplacé
vi.mock("qrcode", () => ({ default: { toCanvas: vi.fn(() => Promise.resolve()) } }));

const PROVIDERS = [{ code: "test", label: "Fournisseur de test" }];

function linkOf(status: "ACTIVE" | "PENDING") {
  return {
    id: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
    provider: "test",
    providerLabel: "Fournisseur de test",
    emailHint: "a***@floorlight.test",
    status,
    createdAt: "2026-11-09T09:00:00Z",
    confirmedAt: status === "ACTIVE" ? "2026-11-09T09:05:00Z" : null,
  };
}

function stubProfile(handlers: Record<string, FakeHandler>) {
  return stubPlatform({
    ...sessionHandlers(fakeAccount()),
    "GET /api/v1/auth/oidc/providers": () => jsonResponse(200, PROVIDERS),
    "GET /api/v1/me/external-identities": () => jsonResponse(200, []),
    // Le profil lit aussi les préférences de notification (EXT-54)
    "GET /api/v1/me/notification-preferences": () => jsonResponse(200, []),
    // … et les sessions ouvertes (EXT-102)
    "GET /api/v1/me/sessions": () => jsonResponse(200, []),
    ...handlers,
  });
}

describe("comptes reliés du profil (EXT-50)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.mocked(leaveForProvider).mockClear();
  });

  it("relie un fournisseur en passant chez lui", async () => {
    const start = vi.fn<FakeHandler>(() =>
      jsonResponse(200, { authorizationUrl: "http://localhost:9400/authorize?state=lien" }),
    );
    stubProfile({ "POST /api/v1/me/external-identities/test/start": start });
    await renderAppAt("/profile");
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Relier Fournisseur de test" }));

    await waitFor(() => {
      expect(leaveForProvider).toHaveBeenCalledWith("http://localhost:9400/authorize?state=lien");
    });
  });

  it("montre une liaison en attente de confirmation par e-mail", async () => {
    stubProfile({
      "GET /api/v1/me/external-identities": () => jsonResponse(200, [linkOf("PENDING")]),
    });
    await renderAppAt("/profile");

    const card = await screen.findByRole("region", { name: "Comptes reliés" });
    expect(await within(card).findByText(/En attente : ouvrez le lien reçu/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Renvoyer le lien" })).toBeInTheDocument();
  });

  it("explique pourquoi la dernière façon d'entrer ne se délie pas", async () => {
    const unlink = vi.fn<FakeHandler>(() =>
      jsonResponse(409, {
        status: 409,
        code: "LAST_WAY_IN",
        detail: "C'est le seul moyen d'entrer dans votre compte : créez d'abord un mot de passe.",
      }),
    );
    stubProfile({
      "GET /api/v1/me/external-identities": () => jsonResponse(200, [linkOf("ACTIVE")]),
      "DELETE /api/v1/me/external-identities/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee": unlink,
    });
    await renderAppAt("/profile");
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Délier Fournisseur de test" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("seul moyen d'entrer");
    expect(unlink).toHaveBeenCalledTimes(1);
  });

  it("n'affiche pas la carte sans fournisseur ni liaison", async () => {
    stubProfile({ "GET /api/v1/auth/oidc/providers": () => jsonResponse(200, []) });
    await renderAppAt("/profile");

    expect(await screen.findByRole("region", { name: "Adresse e-mail" })).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByRole("region", { name: "Comptes reliés" })).toBeNull();
    });
  });
});

describe("changement d'adresse e-mail (EXT-52)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("envoie le lien à la nouvelle adresse et le dit", async () => {
    const request = vi.fn<FakeHandler>(() => new Response(null, { status: 202 }));
    stubProfile({ "POST /api/v1/me/email-change": request });
    await renderAppAt("/profile");
    const user = userEvent.setup();

    await user.type(
      await screen.findByLabelText("Nouvelle adresse e-mail"),
      "nouvelle@floorlight.test",
    );
    const card = screen.getByRole("region", { name: "Adresse e-mail" });
    await user.type(within(card).getByLabelText("Mot de passe"), "les cours montent au printemps");
    await user.click(screen.getByRole("button", { name: "Changer d'adresse" }));

    expect(
      await screen.findByText(/Ouvrez le lien reçu à nouvelle@floorlight.test/),
    ).toBeInTheDocument();
    expect(sentJson(request.mock.calls[0]?.[0])).toEqual({
      newEmail: "nouvelle@floorlight.test",
      currentPassword: "les cours montent au printemps",
    });
  });

  it("affiche le refus du serveur et efface le mot de passe", async () => {
    stubProfile({
      "POST /api/v1/me/email-change": () =>
        jsonResponse(400, {
          status: 400,
          code: "SAME_EMAIL",
          detail: "C'est déjà l'adresse de votre compte.",
        }),
    });
    await renderAppAt("/profile");
    const user = userEvent.setup();

    await user.type(
      await screen.findByLabelText("Nouvelle adresse e-mail"),
      "admin@floorlight.test",
    );
    const card = screen.getByRole("region", { name: "Adresse e-mail" });
    const password = within(card).getByLabelText("Mot de passe");
    await user.type(password, "les cours montent au printemps");
    await user.click(screen.getByRole("button", { name: "Changer d'adresse" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("déjà l'adresse de votre compte");
    expect(password).toHaveValue("");
  });
});
