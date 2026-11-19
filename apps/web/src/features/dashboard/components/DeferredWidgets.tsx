import { type ReactNode, useRef } from "react";

import { useIsNearViewport } from "@/shared/lib/useIsNearViewport";

/**
 * Les widgets se chargent quand ils arrivent à l'écran, pas avant (NFR-01, ADR-094) : avec 600 px
 * d'avance, ceux de l'analyste, à 1 081 px sur un écran de 720, partaient dès l'ouverture et
 * faisaient passer son tableau de bord à 16 requêtes (parcours réel du 19/11/2026). Rien ne les
 * suit dans la page : leur arrivée ne décale rien.
 */
export const APPROACH_PX = 0;

/**
 * Les widgets personnalisables sous le tableau de bord d'un rôle sans portefeuille (formateur,
 * analyste, EXT-129) : loin du premier écran, ils ne se rendent qu'à l'approche. Leur planète, leur
 * carte de chaleur et leurs flux ne retardent plus l'affichage de ce qui compte pour le rôle
 * (Lighthouse sur téléphone).
 */
export function DeferredWidgets({ children }: { children: ReactNode }) {
  const anchor = useRef<HTMLDivElement>(null);
  const isNear = useIsNearViewport(anchor, APPROACH_PX);
  return (
    <div ref={anchor} data-deferred-widgets={isNear ? "shown" : "waiting"}>
      {isNear && children}
    </div>
  );
}
