import { matchPath } from "react-router";

function parameterCount(pattern: string): number {
  return pattern.split("/").filter((part) => part.startsWith(":")).length;
}

/**
 * Le motif d'adresse qui correspond à cette adresse : les adresses fixes d'abord, puis celles qui
 * ont le moins de paramètres (« /markets/places » passe avant « /markets/:symbol ») ; null si aucun.
 */
export function matchedPattern(pathname: string, patterns: readonly string[]): string | null {
  const ordered = [...patterns].sort(
    (first, second) => parameterCount(first) - parameterCount(second),
  );
  return ordered.find((pattern) => matchPath(pattern, pathname) !== null) ?? null;
}
