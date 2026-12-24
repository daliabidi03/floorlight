/** Les pages dont le lecteur a ouvert « Comment faire » (EXT-250), dans ce navigateur. */
const STORAGE_KEY = "floorlight.page-steps.open";

function openPaths(): string[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(stored)
      ? stored.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    // Stockage indisponible ou illisible : le mode d'emploi reste replié, comme à la première visite
    return [];
  }
}

export function arePageStepsOpen(pathname: string): boolean {
  return openPaths().includes(pathname);
}

export function rememberPageSteps(pathname: string, isOpen: boolean): void {
  const others = openPaths().filter((path) => path !== pathname);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(isOpen ? [...others, pathname] : others));
  } catch {
    // Stockage indisponible : le choix vaut pour cette visite seulement
    return;
  }
}
