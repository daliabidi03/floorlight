import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

/**
 * Préférences d'affichage (NFR-04, EXT-08), mémorisées dans le navigateur.
 * À partir de la Phase 2, elles sont aussi enregistrées dans le profil de l'utilisateur.
 */

export type Theme = "dark" | "light";
export type Palette = "standard" | "colorblind";
export type InterfaceMode = "discovery" | "pro";

interface PreferencesState {
  theme: Theme;
  palette: Palette;
  interfaceMode: InterfaceMode;
  isSidebarCollapsed: boolean;
  setTheme: (theme: Theme) => void;
  setPalette: (palette: Palette) => void;
  setInterfaceMode: (mode: InterfaceMode) => void;
  toggleSidebar: () => void;
}

export const PREFERENCES_STORAGE_KEY = "floorlight.preferences";

export const usePreferencesStore = create<PreferencesState>()(
  persist(
    (set) => ({
      theme: "dark",
      palette: "standard",
      interfaceMode: "discovery",
      isSidebarCollapsed: false,
      setTheme: (theme) => {
        set({ theme });
      },
      setPalette: (palette) => {
        set({ palette });
      },
      setInterfaceMode: (interfaceMode) => {
        set({ interfaceMode });
      },
      toggleSidebar: () => {
        set((state) => ({ isSidebarCollapsed: !state.isSidebarCollapsed }));
      },
    }),
    {
      name: PREFERENCES_STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => localStorage),
    },
  ),
);

/** Reporte les préférences sur <html> : les tokens CSS changent instantanément. */
export function applyPreferencesToDocument(
  preferences: Pick<PreferencesState, "theme" | "palette" | "interfaceMode">,
  root: HTMLElement = document.documentElement,
): void {
  root.dataset.theme = preferences.theme;
  root.dataset.palette = preferences.palette;
  root.dataset.mode = preferences.interfaceMode;
}
