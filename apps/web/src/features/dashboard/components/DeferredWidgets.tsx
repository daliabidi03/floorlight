import { type ReactNode, useRef } from "react";

import { useIsNearViewport } from "@/shared/lib/useIsNearViewport";

/** Les widgets se préparent un peu avant d'arriver à l'écran. */
const APPROACH_PX = 600;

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
