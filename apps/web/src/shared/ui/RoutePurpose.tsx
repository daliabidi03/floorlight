import { useLocation } from "react-router";

import { classNames } from "@/shared/lib/class-names";
import { purposeOf } from "@/shared/lib/page-purposes";

/** L'objectif de la page à l'adresse courante (EXT-62) ; rien pour une adresse inconnue. */
export function RoutePurpose({ className }: { className: string | undefined }) {
  const { pathname } = useLocation();
  const purpose = purposeOf(pathname);
  if (purpose === null) {
    return null;
  }
  return (
    <p className={classNames("max-w-3xl text-text-muted", className)}>
      <span className="font-medium text-text">À quoi sert cette page : </span>
      {purpose}
    </p>
  );
}
