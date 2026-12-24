/** Les pages dont le lecteur a replié « Comment faire » (EXT-250), dans ce navigateur. */
const STORAGE_KEY = "floorlight.page-steps.hidden";

function hiddenPaths(): string[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(stored)
      ? stored.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    // Stockage indisponible ou illisible : le mode d'emploi se montre, comme à la première visite
    return [];
  }
}

export function arePageStepsHidden(pathname: string): boolean {
  return hiddenPaths().includes(pathname);
}

export function rememberPageSteps(pathname: string, isHidden: boolean): void {
  const others = hiddenPaths().filter((path) => path !== pathname);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(isHidden ? [...others, pathname] : others));
  } catch {
    // Stockage indisponible : le choix vaut pour cette visite seulement
    return;
  }
}
