import { afterEach, describe, expect, it } from "vitest";

import { PREFERENCES_STORAGE_KEY, usePreferencesStore } from "./preferences-store";

describe("préférences mémorisées", () => {
  afterEach(() => {
    localStorage.clear();
    usePreferencesStore.setState({ referenceCurrency: "USD" });
  });

  it("mémorise la devise dans le navigateur, sans aucun thème (EXT-88)", () => {
    usePreferencesStore.getState().setReferenceCurrency("EUR");

    const saved = JSON.parse(localStorage.getItem(PREFERENCES_STORAGE_KEY) ?? "{}") as {
      state: Record<string, unknown>;
      version: number;
    };
    expect(saved.version).toBe(3);
    expect(saved.state).toMatchObject({ referenceCurrency: "EUR" });
    expect(saved.state).not.toHaveProperty("theme");
    expect(saved.state).not.toHaveProperty("palette");
    expect(saved.state).not.toHaveProperty("interfaceMode");
  });

  it("reprend la devise, le fuseau et la barre latérale d'une version qui avait un thème", async () => {
    localStorage.setItem(
      PREFERENCES_STORAGE_KEY,
      JSON.stringify({
        version: 2,
        state: {
          theme: "light",
          referenceCurrency: "TND",
          timezone: "Europe/Paris",
          isSidebarCollapsed: true,
        },
      }),
    );

    await usePreferencesStore.persist.rehydrate();

    const state = usePreferencesStore.getState();
    expect(state).toMatchObject({
      referenceCurrency: "TND",
      timezone: "Europe/Paris",
      isSidebarCollapsed: true,
    });
    expect(state).not.toHaveProperty("theme");
  });
});
