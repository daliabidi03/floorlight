import { useInRouterContext } from "react-router";

import { RoutePurpose } from "./RoutePurpose";

/**
 * « À quoi sert cette page », visible en haut de chaque page (EXT-62) : le but et ce qu'on peut y
 * faire, en une phrase. Hors d'un routeur (un écran montré seul, en exemple ou en test), aucune
 * adresse : rien à dire.
 */
export function PagePurpose({
  className,
  purpose,
  hasImage = true,
}: {
  className?: string;
  purpose?: string;
  /** `false` : la page des données d'abord (tableau de bord, EXT-134), sans image d'archive. */
  hasImage?: boolean;
}) {
  return useInRouterContext() ? (
    <RoutePurpose className={className} purpose={purpose} hasImage={hasImage} />
  ) : null;
}
