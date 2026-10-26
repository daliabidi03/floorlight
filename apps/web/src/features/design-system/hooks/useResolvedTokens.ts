import { useMemo } from "react";

import { usePreferencesStore } from "@/shared/lib/preferences-store";

/**
 * Valeurs réelles des tokens CSS dans le thème courant. Le thème est appliqué sur <html> avant le
 * nouveau rendu (main.tsx) : il suffit donc de relire les valeurs quand il change.
 */
export function useResolvedTokens(tokenNames: readonly string[]): Record<string, string> {
  const theme = usePreferencesStore((state) => state.theme);
  const palette = usePreferencesStore((state) => state.palette);

  return useMemo(() => {
    const styles = getComputedStyle(document.documentElement);
    return Object.fromEntries(
      tokenNames.map((name) => [name, styles.getPropertyValue(name).trim()]),
    );
    // Le thème et la palette changent les valeurs lues : ce sont de vraies dépendances.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tokenNames, theme, palette]);
}
