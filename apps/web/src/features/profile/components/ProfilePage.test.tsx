import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { fakeAccount, sessionHandlers, stubPlatform } from "@/test/fake-api";
import { type FakeHandler, sentJson } from "@/test/fake-api";
import { jsonResponse, renderAppAt } from "@/test/render";

// jsdom ne dessine pas dans un canvas : le QR code est remplacé, le reste de la page est réel.
vi.mock("qrcode", () => ({ default: { toCanvas: vi.fn(() => Promise.resolve()) } }));

describe("Mon profil (EXT-08, SEC-01, SEC-05)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("enregistre dans le profil une préférence changée", async () => {
    const savePreferences = vi.fn<FakeHandler>(() =>
      jsonResponse(200, {
        theme: "DARK",
        interfaceMode: "PRO",
        isColorblindPalette: false,
        referenceCurrency: "TND",
        timezone: "Africa/Tunis",
      }),
    );
    stubPlatform({
      ...sessionHandlers(fakeAccount()),
      "PUT /api/v1/me/preferences": savePreferences,
    });
    renderAppAt("/profile");
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByLabelText("Devise de référence"), "TND");

    await waitFor(() => {
      expect(savePreferences).toHaveBeenCalled();
    });
    const body = sentJson(savePreferences.mock.calls.at(-1)?.[0]) as {
      referenceCurrency: string;
    };
    expect(body.referenceCurrency).toBe("TND");
  });

  it("guide l'activation de la double authentification : QR code, clé, puis code", async () => {
    const enable = vi.fn<FakeHandler>(() => new Response(null, { status: 204 }));
    stubPlatform({
      ...sessionHandlers(fakeAccount()),
      "POST /api/v1/me/totp/setup": () =>
        jsonResponse(200, {
          secret: "JBSWY3DPEHPK3PXP",
          provisioningUri: "otpauth://totp/Floorlight:Admin",
        }),
      "POST /api/v1/me/totp/enable": enable,
    });
    renderAppAt("/profile");
    const user = userEvent.setup();

    await user.click(
      await screen.findByRole("button", { name: "Activer la double authentification" }),
    );
    expect(await screen.findByRole("img", { name: /QR code/ })).toBeInTheDocument();
    expect(screen.getByText("JBSWY3DPEHPK3PXP")).toBeInTheDocument();
    await user.type(screen.getByLabelText("Code affiché par l'application"), "123456");
    await user.click(screen.getByRole("button", { name: "Confirmer et activer" }));

    await waitFor(() => {
      expect(enable).toHaveBeenCalledTimes(1);
    });
  });

  it("supprime le compte après confirmation par le mot de passe, puis revient à l'accueil", async () => {
    const deletion = vi.fn<FakeHandler>(() => new Response(null, { status: 204 }));
    stubPlatform({ ...sessionHandlers(fakeAccount()), "POST /api/v1/me/deletion": deletion });
    renderAppAt("/profile");
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Supprimer mon compte" }));
    const confirm = await screen.findByRole("button", { name: "Supprimer définitivement" });
    expect(confirm).toBeDisabled();
    await user.type(
      screen.getByLabelText("Mot de passe, pour confirmer"),
      "les cours montent au printemps",
    );
    await user.click(confirm);

    expect(
      await screen.findByRole("heading", { level: 1, name: "Floorlight" }),
    ).toBeInTheDocument();
    expect(deletion).toHaveBeenCalledTimes(1);
  });
});
