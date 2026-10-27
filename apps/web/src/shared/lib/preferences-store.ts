import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

/**
 * Préférences d'affichage (NFR-04, EXT-08), mémorisées dans le navigateur pour un affichage
 * immédiat, et enregistrées dans le profil de l'utilisateur connecté (usePreferencesSync).
 */

export type Theme = "dark" | "light";
export type Palette = "standard" | "colorblind";
export type InterfaceMode = "discovery" | "pro";
export type ReferenceCurrency = "USD" | "EUR" | "TND";

export const DEFAULT_TIMEZONE = "Africa/Tunis";

/** Préférences enregistrées dans le profil (les autres réglages restent propres à ce navigateur). */
export interface ProfilePreferences {
  theme: Theme;
  palette: Palette;
  interfaceMode: InterfaceMode;
  referenceCurrency: ReferenceCurrency;
  timezone: string;
}

interface PreferencesState extends ProfilePreferences {
  isSidebarCollapsed: boolean;
  setTheme: (theme: Theme) => void;
  setPalette: (palette: Palette) => void;
  setInterfaceMode: (mode: InterfaceMode) => void;
  setReferenceCurrency: (currency: ReferenceCurrency) => void;
  setTimezone: (timezone: string) => void;
  /** Reprend les préférences lues dans le profil, après la connexion. */
  applyProfilePreferences: (preferences: ProfilePreferences) => void;
  toggleSidebar: () => void;
}

export const PREFERENCES_STORAGE_KEY = "floorlight.preferences";

export const usePreferencesStore = create<PreferencesState>()(
  persist(
    (set) => ({
      theme: "dark",
      palette: "standard",
      interfaceMode: "discovery",
      referenceCurrency: "USD",
      timezone: DEFAULT_TIMEZONE,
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
      setReferenceCurrency: (referenceCurrency) => {
        set({ referenceCurrency });
      },
      setTimezone: (timezone) => {
        set({ timezone });
      },
      applyProfilePreferences: (preferences) => {
        set(preferences);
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

/** Préférences du profil extraites de l'état complet (même ordre de champs à chaque fois). */
export function profilePreferencesOf(state: ProfilePreferences): ProfilePreferences {
  return {
    theme: state.theme,
    palette: state.palette,
    interfaceMode: state.interfaceMode,
    referenceCurrency: state.referenceCurrency,
    timezone: state.timezone,
  };
}
