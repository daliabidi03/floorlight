/**
 * L'entrée de menu de la page ouverte : le chemin le plus long qui la contient. Sur « Stress tests
 * publiés », c'est elle, pas « Stress testing » ; sur un résultat de stress test, qui n'a pas
 * d'entrée, « Stress testing » (relecture n° 3 d'EXT-240). Aucune : `null`.
 */
export function currentEntryPath(paths: readonly string[], pathname: string): string | null {
  const containing = paths.filter((path) => pathname === path || pathname.startsWith(`${path}/`));
  return containing.reduce<string | null>(
    (longest, path) => (longest === null || path.length > longest.length ? path : longest),
    null,
  );
}
