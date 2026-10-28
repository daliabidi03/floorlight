import { useMemo } from "react";

import { useEffectiveTheme } from "@/shared/lib/use-effective-theme";

/**
 * Valeurs réelles des tokens CSS dans le thème courant. Le thème est appliqué sur <html> avant le
 * nouveau rendu (main.tsx) : il suffit donc de relire les valeurs quand il change.
 */
export function useResolvedTokens(tokenNames: readonly string[]): Record<string, string> {
  const theme = useEffectiveTheme();

  return useMemo(() => {
    const styles = getComputedStyle(document.documentElement);
    return Object.fromEntries(
      tokenNames.map((name) => [name, styles.getPropertyValue(name).trim()]),
    );
    // Le thème change les valeurs lues : c'est une vraie dépendance.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tokenNames, theme]);
}
