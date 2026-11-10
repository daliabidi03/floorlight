import { useLocation } from "react-router";

import { pageImageOf } from "@/shared/lib/archive-images";
import { purposeOf } from "@/shared/lib/page-purposes";

import { PurposeLine } from "./PurposeLine";

/** L'objectif de la page à l'adresse courante (EXT-62) ; rien pour une adresse inconnue. */
export function RoutePurpose({ className }: { className: string | undefined }) {
  const { pathname } = useLocation();
  const purpose = purposeOf(pathname);
  if (purpose === null) {
    return null;
  }
  return <PurposeLine purpose={purpose} image={pageImageOf(pathname)} className={className} />;
}
