import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { usePreferencesStore } from "@/shared/lib/preferences-store";
import {
  ANONYMOUS_HANDLERS,
  fakeAccount,
  type FakeHandler,
  sentJson,
  sessionHandlers,
  stubPlatform,
} from "@/test/fake-api";
import { jsonResponse, renderAppAt } from "@/test/render";

/** Bouton de thème de la barre du haut (NFR-04, étape A du 28/10/2026). */
describe("bouton de thème", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    usePreferencesStore.setState({ theme: null });
  });

  it("sans choix, montre le thème du système, puis bascule et mémorise le choix", async () => {
    // Système en thème clair (setup.ts : seule « min-width » correspond)
    stubPlatform(ANONYMOUS_HANDLERS);
    await renderAppAt("/");
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Passer au thème sombre" }));

    expect(usePreferencesStore.getState().theme).toBe("dark");
    expect(screen.getByRole("button", { name: "Passer au thème clair" })).toBeInTheDocument();
  });

  it("enregistre le choix dans le profil de l'utilisateur connecté", async () => {
    const savePreferences = vi.fn<FakeHandler>(() =>
      jsonResponse(200, { theme: "DARK", referenceCurrency: "USD", timezone: "Africa/Tunis" }),
    );
    stubPlatform({
      ...sessionHandlers(fakeAccount()),
      "PUT /api/v1/me/preferences": savePreferences,
    });
    await renderAppAt("/dashboard");
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Passer au thème sombre" }));

    await waitFor(() => {
      expect(savePreferences).toHaveBeenCalled();
    });
    expect(sentJson(savePreferences.mock.calls.at(-1)?.[0])).toMatchObject({ theme: "DARK" });
  });

  it("garde un thème choisi avant la connexion, sur un profil qui n'en a pas encore", async () => {
    usePreferencesStore.setState({ theme: "dark" });
    const savePreferences = vi.fn<FakeHandler>(() =>
      jsonResponse(200, { theme: "DARK", referenceCurrency: "USD", timezone: "Africa/Tunis" }),
    );
    stubPlatform({
      ...sessionHandlers(fakeAccount()),
      "PUT /api/v1/me/preferences": savePreferences,
    });

    await renderAppAt("/dashboard");

    await waitFor(() => {
      expect(savePreferences).toHaveBeenCalled();
    });
    expect(sentJson(savePreferences.mock.calls.at(-1)?.[0])).toMatchObject({ theme: "DARK" });
    expect(usePreferencesStore.getState().theme).toBe("dark");
  });

  it("applique le thème enregistré dans le profil", async () => {
    stubPlatform({
      ...sessionHandlers(fakeAccount()),
      "GET /api/v1/me/preferences": () =>
        jsonResponse(200, { theme: "DARK", referenceCurrency: "USD", timezone: "Africa/Tunis" }),
    });

    await renderAppAt("/dashboard");

    expect(
      await screen.findByRole("button", { name: "Passer au thème clair" }),
    ).toBeInTheDocument();
  });
});
