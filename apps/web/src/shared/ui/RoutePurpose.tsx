import { useLocation } from "react-router";

import { pageImageOf } from "@/shared/lib/archive-images";
import { purposeOf } from "@/shared/lib/page-purposes";

import { PurposeLine } from "./PurposeLine";

/**
 * L'objectif de la page à l'adresse courante (EXT-62) ; rien pour une adresse inconnue. Une page
 * dont l'objectif dépend du lecteur (le tableau de bord d'un administrateur) donne le sien.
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
  const purpose = ownPurpose ?? purposeOf(pathname);
  if (purpose === null) {
    return null;
  }
  return (
    <PurposeLine
      purpose={purpose}
      image={hasImage ? pageImageOf(pathname) : null}
      className={className}
    />
  );
}
