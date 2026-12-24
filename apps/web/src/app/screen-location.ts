import type { LucideIcon } from "lucide-react";
import { matchPath } from "react-router";

import { ALL_SCREENS, NAVIGATION, type Screen } from "./navigation";

/** Un pas de l'emplacement : un lien s'il mène à une page de la barre latérale que l'on peut ouvrir. */
export interface LocationStep {
  label: string;
  to?: string;
}

/** Le nombre de segments fixes d'un chemin (« /markets/places » : 2 ; « /markets/:symbol » : 1). */
function fixedSegments(path: string): number {
  return path.split("/").filter((segment) => segment !== "" && !segment.startsWith(":")).length;
}

/** L'écran de l'adresse : le plus précis quand plusieurs conviennent (« /markets/places » avant « /markets/:symbol »). */
function screenAt(pathname: string): Screen | undefined {
  return ALL_SCREENS.filter((screen) => matchPath(screen.path, pathname) !== null).sort(
    (first, second) => fixedSegments(second.path) - fixedSegments(first.path),
  )[0];
}

/** L'icône de l'écran de l'adresse, celle de la barre latérale. */
export function screenIconAt(pathname: string): LucideIcon | undefined {
  return screenAt(pathname)?.icon;
}

/** La rubrique de la barre latérale qui contient l'écran, ou son parent le plus proche. */
function sectionOf(path: string): { label: string; parent: Screen } | undefined {
  const candidates = NAVIGATION.flatMap((group) =>
    group.screens
      .filter((screen) => path === screen.path || path.startsWith(`${screen.path}/`))
      .map((screen) => ({ label: group.label, parent: screen })),
  );
  return candidates.sort(
    (first, second) => second.parent.path.length - first.parent.path.length,
  )[0];
}

/**
 * Où l'on est (EXT-236-R2, ADR-105 D2) : la rubrique de la barre latérale, la page parente si l'on
 * est sur une fiche (« Marchés » pour la fiche d'un actif), puis la page. Lu dans la carte des
 * écrans, jamais écrit à la main. Vide pour une adresse qui n'est pas un écran de l'application.
 */
export function screenLocation(
  pathname: string,
  canOpenPath: (path: string) => boolean,
): LocationStep[] {
  const screen = screenAt(pathname);
  if (screen === undefined) {
    return [];
  }
  const section = sectionOf(screen.path);
  if (section === undefined) {
    return [{ label: screen.label }];
  }
  if (section.parent === screen) {
    return [{ label: section.label }, { label: screen.label }];
  }
  const parent: LocationStep = canOpenPath(section.parent.path)
    ? { label: section.parent.label, to: section.parent.path }
    : { label: section.parent.label };
  return [{ label: section.label }, parent, { label: screen.label }];
}
