import { useMemo } from "react";

import { useSpaceTheme } from "@/shared/lib/space";

/**
 * Valeurs réelles des tokens CSS dans le thème de l'espace affiché (EXT-88) : relues quand il
 * change.
 */
export function useResolvedTokens(tokenNames: readonly string[]): Record<string, string> {
  const theme = useSpaceTheme();

  return useMemo(() => {
    const styles = getComputedStyle(document.documentElement);
    return Object.fromEntries(
      tokenNames.map((name) => [name, styles.getPropertyValue(name).trim()]),
    );
    // Le thème change les valeurs lues : c'est une vraie dépendance.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tokenNames, theme]);
}
