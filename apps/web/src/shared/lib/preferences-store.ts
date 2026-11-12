import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import type { ReferenceCurrency } from "@/shared/i18n/currencies";

/**
 * Préférences de l'utilisateur, mémorisées dans le navigateur pour un affichage immédiat, et
 * enregistrées dans le profil de l'utilisateur connecté (usePreferencesSync).
 *
 * Aucun thème à régler : chaque espace a le sien (EXT-88, shared/lib/space.ts). Un seul mode
 * (guidé) et une seule palette gain / perte (étape A du 28/10/2026, ADR-004 §4).
 */

export type { ReferenceCurrency };

export const DEFAULT_TIMEZONE = "Africa/Tunis";

/** Préférences enregistrées dans le profil (la barre latérale reste propre à ce navigateur). */
export interface ProfilePreferences {
  referenceCurrency: ReferenceCurrency;
  timezone: string;
}

interface PreferencesState extends ProfilePreferences {
  isSidebarCollapsed: boolean;
  setReferenceCurrency: (currency: ReferenceCurrency) => void;
  setTimezone: (timezone: string) => void;
  /** Reprend les préférences lues dans le profil, après la connexion. */
  applyProfilePreferences: (preferences: ProfilePreferences) => void;
  toggleSidebar: () => void;
}

export const PREFERENCES_STORAGE_KEY = "floorlight.preferences";
const STORAGE_VERSION = 3;

export const usePreferencesStore = create<PreferencesState>()(
  persist(
    (set) => ({
      referenceCurrency: "USD",
      timezone: DEFAULT_TIMEZONE,
      isSidebarCollapsed: false,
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
      // Versions 1 et 2 : un thème choisi (et, en version 1, une palette et un mode). Seuls la
      // barre latérale, la devise et le fuseau sont repris : le thème dépend désormais de l'espace.
      migrate: (persisted) => {
        const previous = (persisted ?? {}) as Partial<PreferencesState>;
        return {
          referenceCurrency: previous.referenceCurrency ?? "USD",
          timezone: previous.timezone ?? DEFAULT_TIMEZONE,
          isSidebarCollapsed: previous.isSidebarCollapsed ?? false,
        };
      },
    },
  ),
);

/** Préférences du profil extraites de l'état complet (même ordre de champs à chaque fois). */
export function profilePreferencesOf(state: ProfilePreferences): ProfilePreferences {
  return {
    referenceCurrency: state.referenceCurrency,
    timezone: state.timezone,
  };
}
