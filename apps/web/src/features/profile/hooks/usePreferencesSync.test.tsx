import { QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { PreferencesPayload } from "@/shared/lib/api/generated/core-api";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { createAppQueryClient } from "@/shared/lib/query-client";
import { useSessionStore } from "@/shared/lib/session-store";
import { sentJson, stubPlatform } from "@/test/fake-api";
import { jsonResponse } from "@/test/render";

import { usePreferencesSync } from "./usePreferencesSync";

function Synchronized() {
  usePreferencesSync();
  return null;
}

/** Le profil enregistré côté serveur : la lecture le rend, l'enregistrement le remplace. */
let savedProfile: PreferencesPayload;

function stubProfile() {
  return stubPlatform({
    "GET /api/v1/me/preferences": () => jsonResponse(200, savedProfile),
    "PUT /api/v1/me/preferences": (init) => {
      savedProfile = sentJson(init) as PreferencesPayload;
      return jsonResponse(200, savedProfile);
    },
  });
}

describe("usePreferencesSync", () => {
  beforeEach(() => {
    savedProfile = { theme: "LIGHT", referenceCurrency: "USD", timezone: "Africa/Tunis" };
    usePreferencesStore.setState({
      theme: null,
      referenceCurrency: "USD",
      timezone: "Africa/Tunis",
    });
    useSessionStore.getState().startSession("jeton-de-test");
  });

  afterEach(() => {
    // Démonter avant de fermer la session : sinon la synchronisation réagit à la fermeture
    cleanup();
    useSessionStore.setState({ status: "checking", accessToken: null });
  });

  it("applique le profil enregistré à la connexion", async () => {
    stubProfile();
    usePreferencesStore.setState({ theme: "dark" });

    render(
      <QueryClientProvider client={createAppQueryClient()}>
        <Synchronized />
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(usePreferencesStore.getState().theme).toBe("light");
    });
  });

  it("garde le thème choisi quand le cadre de l'application est remonté", async () => {
    const fetchSpy = stubProfile();
    // Un seul cache pour toute la session, comme dans l'application : changer de cadre (une page
    // ouverte aux visiteurs après une page de l'application) démonte et remonte la synchronisation
    const queryClient = createAppQueryClient();
    const first = render(
      <QueryClientProvider client={queryClient}>
        <Synchronized />
      </QueryClientProvider>,
    );
    await waitFor(() => {
      expect(usePreferencesStore.getState().theme).toBe("light");
    });

    act(() => {
      usePreferencesStore.getState().setTheme("dark");
    });
    await waitFor(() => {
      expect(savedProfile.theme).toBe("DARK");
    });
    first.unmount();

    render(
      <QueryClientProvider client={queryClient}>
        <Synchronized />
      </QueryClientProvider>,
    );
    // Parcours réel du 09/11/2026 : le profil gardé en cache, d'avant le choix, était réappliqué
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    expect(usePreferencesStore.getState().theme).toBe("dark");
    expect(fetchSpy.mock.calls.filter(([, init]) => init?.method === "PUT")).toHaveLength(1);
  });
});
