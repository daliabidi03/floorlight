import { useLocation } from "react-router";

import { pageImageOf } from "@/shared/lib/archive-images";
import { useSpaceTheme } from "@/shared/lib/space";
import { purposeOf } from "@/shared/lib/page-purposes";

import { PurposeLine } from "./PurposeLine";

/**
 * L'objectif de la page à l'adresse courante (EXT-62) ; rien pour une adresse inconnue. Une page
 * dont l'objectif dépend du lecteur (le tableau de bord d'un administrateur) donne le sien.
 * La vignette de la page reste sur la partie publique ; une page de travail n'a plus d'image
 * décorative (EXT-243, A.2 n° 4, ADR-110).
 */
export function RoutePurpose({
  className,
  purpose: ownPurpose,
  hasImage,
}: {
  className: string | undefined;
  purpose: string | undefined;
  hasImage: boolean;
}) {
  const { pathname } = useLocation();
  const isWorkPage = useSpaceTheme() === "dark";
  const purpose = ownPurpose ?? purposeOf(pathname);
  if (purpose === null) {
    return null;
  }
  return (
    <PurposeLine
      purpose={purpose}
      image={hasImage && !isWorkPage ? pageImageOf(pathname) : null}
      className={className}
    />
  );
}
