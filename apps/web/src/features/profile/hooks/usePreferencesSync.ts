import { useEffect, useRef } from "react";

import {
  type PreferencesPayload,
  useGetMyPreferences,
  useUpdateMyPreferences,
} from "@/shared/lib/api/generated/core-api";
import {
  type ProfilePreferences,
  profilePreferencesOf,
  usePreferencesStore,
} from "@/shared/lib/preferences-store";
import { useSessionStore } from "@/shared/lib/session-store";

function fromPayload(payload: PreferencesPayload): ProfilePreferences {
  return {
    theme: payload.theme === "LIGHT" ? "light" : "dark",
    palette: payload.isColorblindPalette ? "colorblind" : "standard",
    interfaceMode: payload.interfaceMode === "PRO" ? "pro" : "discovery",
    referenceCurrency: payload.referenceCurrency,
    timezone: payload.timezone,
  };
}

function toPayload(preferences: ProfilePreferences): PreferencesPayload {
  return {
    theme: preferences.theme === "light" ? "LIGHT" : "DARK",
    interfaceMode: preferences.interfaceMode === "pro" ? "PRO" : "DISCOVERY",
    isColorblindPalette: preferences.palette === "colorblind",
    referenceCurrency: preferences.referenceCurrency,
    timezone: preferences.timezone,
  };
}

/**
 * Préférences enregistrées dans le profil (EXT-08, NFR-04) : elles suivent l'utilisateur d'un
 * appareil à l'autre. À la connexion, celles du profil s'appliquent ; ensuite, chaque changement
 * (menu des préférences, page Profil) est enregistré.
 */
export function usePreferencesSync(): void {
  const isAuthenticated = useSessionStore((state) => state.status === "authenticated");
  const saved = useGetMyPreferences({ query: { enabled: isAuthenticated } });
  const { mutate: save } = useUpdateMyPreferences();
  /** Dernières préférences connues du serveur : rien n'est renvoyé tant qu'elles n'ont pas changé. */
  const lastSaved = useRef<string | null>(null);

  useEffect(() => {
    if (saved.data?.status !== 200) {
      return;
    }
    const store = usePreferencesStore.getState();
    store.applyProfilePreferences(fromPayload(saved.data.data));
    lastSaved.current = JSON.stringify(profilePreferencesOf(usePreferencesStore.getState()));
  }, [saved.data]);

  useEffect(() => {
    if (!isAuthenticated) {
      lastSaved.current = null;
      return undefined;
    }
    return usePreferencesStore.subscribe((state) => {
      const preferences = profilePreferencesOf(state);
      const serialized = JSON.stringify(preferences);
      // Avant la lecture du profil, ou sans changement : rien à enregistrer
      if (lastSaved.current === null || serialized === lastSaved.current) {
        return;
      }
      lastSaved.current = serialized;
      save({ data: toPayload(preferences) });
    });
  }, [isAuthenticated, save]);
}
