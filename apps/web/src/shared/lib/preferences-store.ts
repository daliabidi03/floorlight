import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import type { ReferenceCurrency } from "@/shared/i18n/currencies";

/**
 * Préférences de l'utilisateur (NFR-04), mémorisées dans le navigateur pour un affichage
 * immédiat, et enregistrées dans le profil de l'utilisateur connecté (usePreferencesSync).
 *
 * Thème : `null` tant que l'utilisateur n'a rien choisi ; l'interface suit alors la préférence de
 * son système (sombre ou clair). Un seul mode (guidé) et une seule palette gain / perte : il n'y a
 * rien d'autre à régler (étape A du 28/10/2026, ADR-004 §4).
 */

export type Theme = "dark" | "light";
export type { ReferenceCurrency };

export const DEFAULT_TIMEZONE = "Africa/Tunis";
const DARK_SYSTEM_QUERY = "(prefers-color-scheme: dark)";

/** Préférences enregistrées dans le profil (les autres réglages restent propres à ce navigateur). */
export interface ProfilePreferences {
  theme: Theme | null;
  referenceCurrency: ReferenceCurrency;
  timezone: string;
}

interface PreferencesState extends ProfilePreferences {
  isSidebarCollapsed: boolean;
  setTheme: (theme: Theme) => void;
  setReferenceCurrency: (currency: ReferenceCurrency) => void;
  setTimezone: (timezone: string) => void;
  /** Reprend les préférences lues dans le profil, après la connexion. */
  applyProfilePreferences: (preferences: ProfilePreferences) => void;
  toggleSidebar: () => void;
}

export const PREFERENCES_STORAGE_KEY = "floorlight.preferences";
const STORAGE_VERSION = 2;

export const usePreferencesStore = create<PreferencesState>()(
  persist(
    (set) => ({
      theme: null,
      referenceCurrency: "USD",
      timezone: DEFAULT_TIMEZONE,
      isSidebarCollapsed: false,
      setTheme: (theme) => {
        set({ theme });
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
      version: STORAGE_VERSION,
      storage: createJSONStorage(() => localStorage),
      // Version 1 : thème imposé (sombre par défaut), palette et mode. Seuls la barre latérale, la
      // devise et le fuseau sont repris : le thème revient à celui du système.
      migrate: (persisted) => {
        const previous = (persisted ?? {}) as Partial<PreferencesState>;
        return {
          theme: null,
          referenceCurrency: previous.referenceCurrency ?? "USD",
          timezone: previous.timezone ?? DEFAULT_TIMEZONE,
          isSidebarCollapsed: previous.isSidebarCollapsed ?? false,
        };
      },
    },
  ),
);

/** Thème du système de l'utilisateur ; sombre si le navigateur ne le dit pas. */
export function systemTheme(): Theme {
  if (typeof window.matchMedia !== "function") {
    return "dark";
  }
  return window.matchMedia(DARK_SYSTEM_QUERY).matches ? "dark" : "light";
}

/** Thème affiché : celui choisi, sinon celui du système. */
export function effectiveTheme(theme: Theme | null): Theme {
  return theme ?? systemTheme();
}

/** Reporte le thème sur <html> : les tokens CSS changent instantanément. */
export function applyPreferencesToDocument(
  preferences: Pick<PreferencesState, "theme">,
  root: HTMLElement = document.documentElement,
): void {
  root.dataset.theme = effectiveTheme(preferences.theme);
}

/** Suit les changements du thème du système, tant que l'utilisateur n'a rien choisi. */
export function followSystemTheme(onChange: () => void): () => void {
  if (typeof window.matchMedia !== "function") {
    return () => undefined;
  }
  const query = window.matchMedia(DARK_SYSTEM_QUERY);
  query.addEventListener("change", onChange);
  return () => {
    query.removeEventListener("change", onChange);
  };
}

/** Préférences du profil extraites de l'état complet (même ordre de champs à chaque fois). */
export function profilePreferencesOf(state: ProfilePreferences): ProfilePreferences {
  return {
    theme: state.theme,
    referenceCurrency: state.referenceCurrency,
    timezone: state.timezone,
  };
}
