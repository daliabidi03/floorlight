import { afterEach, describe, expect, it, vi } from "vitest";

import {
  applyPreferencesToDocument,
  PREFERENCES_STORAGE_KEY,
  usePreferencesStore,
} from "./preferences-store";

function systemPrefersDark(isDark: boolean): void {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: query.includes("dark") ? isDark : !isDark,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
}

describe("thème", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    usePreferencesStore.setState({ theme: null });
  });

  it("suit la préférence du système tant que rien n'est choisi", () => {
    const root = document.createElement("html");

    systemPrefersDark(false);
    applyPreferencesToDocument({ theme: null }, root);
    expect(root.dataset.theme).toBe("light");

    systemPrefersDark(true);
    applyPreferencesToDocument({ theme: null }, root);
    expect(root.dataset.theme).toBe("dark");
  });

  it("applique le thème choisi, quel que soit le système", () => {
    const root = document.createElement("html");
    systemPrefersDark(true);

    applyPreferencesToDocument({ theme: "light" }, root);

    expect(root.dataset.theme).toBe("light");
    expect(root.dataset).not.toHaveProperty("palette");
    expect(root.dataset).not.toHaveProperty("mode");
  });

  it("mémorise le choix dans le navigateur", () => {
    usePreferencesStore.getState().setTheme("light");

    const saved = JSON.parse(localStorage.getItem(PREFERENCES_STORAGE_KEY) ?? "{}") as {
      state: Record<string, unknown>;
      version: number;
    };
    expect(saved.version).toBe(2);
    expect(saved.state).toMatchObject({ theme: "light" });
    expect(saved.state).not.toHaveProperty("palette");
    expect(saved.state).not.toHaveProperty("interfaceMode");
  });
});
