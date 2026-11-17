import { createElement } from "react";

import { screenIcon } from "../navigation";

/** Taille et trait uniques des icônes de navigation (EXT-133) : 18 px, trait de 1,75. */
export const NAV_ICON_SIZE = 18;
export const NAV_ICON_STROKE = 1.75;

/**
 * L'icône d'un écran, décorative : le libellé de l'entrée nomme l'écran pour le lecteur d'écran.
 * Elle prend la couleur du texte, si bien que l'entrée active et le survol la changent avec lui.
 */
export function NavIcon({ path, size = NAV_ICON_SIZE }: { path: string; size?: number }) {
  const Icon = screenIcon(path);
  if (Icon === undefined) {
    return <span aria-hidden="true" className="shrink-0" style={{ width: size, height: size }} />;
  }
  // createElement : l'icône est une référence de la carte des écrans, pas un composant créé ici
  return createElement(Icon, {
    size,
    strokeWidth: NAV_ICON_STROKE,
    "aria-hidden": true,
    className: "shrink-0",
  });
}
