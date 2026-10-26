import { describe, expect, it } from "vitest";

import {
  applyPreferencesToDocument,
  PREFERENCES_STORAGE_KEY,
  usePreferencesStore,
} from "./preferences-store";

describe("préférences d'affichage", () => {
  it("reporte thème, palette et mode sur l'élément racine", () => {
    const root = document.createElement("html");

    applyPreferencesToDocument(
      { theme: "light", palette: "colorblind", interfaceMode: "pro" },
      root,
    );

    expect(root.dataset).toMatchObject({ theme: "light", palette: "colorblind", mode: "pro" });
  });

  it("mémorise le choix dans le navigateur (EXT-08)", () => {
    usePreferencesStore.getState().setInterfaceMode("pro");
    usePreferencesStore.getState().setTheme("light");

    const saved = JSON.parse(localStorage.getItem(PREFERENCES_STORAGE_KEY) ?? "{}") as {
      state: { interfaceMode: string; theme: string };
    };
    expect(saved.state).toMatchObject({ interfaceMode: "pro", theme: "light" });
  });
});
