import { useInRouterContext } from "react-router";

import { RoutePurpose } from "./RoutePurpose";

/**
 * « À quoi sert cette page », visible en haut de chaque page (EXT-62) : le but et ce qu'on peut y
 * faire, en une phrase. Hors d'un routeur (un écran montré seul, en exemple ou en test), aucune
 * adresse : rien à dire.
 */
export function PagePurpose({ className }: { className?: string }) {
  return useInRouterContext() ? <RoutePurpose className={className} /> : null;
}
