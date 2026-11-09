import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";

import {
  getGetMyPreferencesQueryKey,
  type getMyPreferencesResponse,
  type PreferencesPayload,
  useGetMyPreferences,
  useUpdateMyPreferences,
} from "@/shared/lib/api/generated/core-api";
import {
  type ProfilePreferences,
  profilePreferencesOf,
  type Theme,
  usePreferencesStore,
} from "@/shared/lib/preferences-store";
import { useSessionStore } from "@/shared/lib/session-store";

function themeFromPayload(theme: PreferencesPayload["theme"]): Theme | null {
  if (theme === null) {
    return null;
  }
  return theme === "LIGHT" ? "light" : "dark";
}

function fromPayload(payload: PreferencesPayload): ProfilePreferences {
  return {
    theme: themeFromPayload(payload.theme),
    referenceCurrency: payload.referenceCurrency,
    timezone: payload.timezone,
  };
}

function toPayload(preferences: ProfilePreferences): PreferencesPayload {
  const themes = { dark: "DARK", light: "LIGHT" } as const;
  return {
    theme: preferences.theme === null ? null : themes[preferences.theme],
    referenceCurrency: preferences.referenceCurrency,
    timezone: preferences.timezone,
  };
}

/**
 * Préférences enregistrées dans le profil (NFR-04) : elles suivent l'utilisateur d'un appareil à
 * l'autre. À la connexion, celles du profil s'appliquent ; un thème choisi avant la connexion, sur
 * un profil qui n'en a pas encore, est gardé et enregistré. Ensuite, chaque changement (bouton de
 * thème, page Profil) est enregistré.
 *
 * Le profil gardé en cache suit chaque enregistrement (EXT-46) : relu plus tard, par exemple par
 * un cadre remonté, il ne ramène jamais un thème d'avant le choix.
 */
export function usePreferencesSync(): void {
  const isAuthenticated = useSessionStore((state) => state.status === "authenticated");
  const saved = useGetMyPreferences({ query: { enabled: isAuthenticated } });
  const queryClient = useQueryClient();
  const { mutate: save } = useUpdateMyPreferences({
    mutation: {
      onSuccess: (response) => {
        queryClient.setQueryData<getMyPreferencesResponse>(getGetMyPreferencesQueryKey(), response);
      },
    },
  });
  /** Dernières préférences connues du serveur : rien n'est renvoyé tant qu'elles n'ont pas changé. */
  const lastSaved = useRef<string | null>(null);

  useEffect(() => {
    if (saved.data?.status !== 200) {
      return;
    }
    const fromProfile = fromPayload(saved.data.data);
    lastSaved.current = JSON.stringify(profilePreferencesOf(fromProfile));
    const store = usePreferencesStore.getState();
    store.applyProfilePreferences({ ...fromProfile, theme: fromProfile.theme ?? store.theme });
  }, [saved.data]);

  useEffect(() => {
    if (!isAuthenticated) {
      lastSaved.current = null;
      return undefined;
    }
    const saveIfChanged = (state: ProfilePreferences) => {
      const preferences = profilePreferencesOf(state);
      const serialized = JSON.stringify(preferences);
      // Avant la lecture du profil, ou sans changement : rien à enregistrer
      if (lastSaved.current === null || serialized === lastSaved.current) {
        return;
      }
      lastSaved.current = serialized;
      const payload = toPayload(preferences);
      // Le cache dit tout de suite ce qui part au serveur ; la réponse le confirme ensuite
      queryClient.setQueryData<getMyPreferencesResponse>(getGetMyPreferencesQueryKey(), {
        data: payload,
        status: 200,
        headers: new Headers(),
      });
      save({ data: payload });
    };
    // Le profil a pu être lu avant cet abonnement (données déjà en cache) : écart rattrapé ici
    saveIfChanged(usePreferencesStore.getState());
    return usePreferencesStore.subscribe(saveIfChanged);
  }, [isAuthenticated, queryClient, save]);
}
