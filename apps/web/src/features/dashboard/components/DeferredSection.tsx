import { useIsFetching } from "@tanstack/react-query";
import { type ReactNode, useRef, useState } from "react";

import { classNames } from "@/shared/lib/class-names";
import { useIsNearViewport } from "@/shared/lib/useIsNearViewport";

/** Chargé quand il devient visible, pas avant : rien sous la ligne de flottaison au premier écran. */
const VISIBLE_MARGIN_PX = 0;

/**
 * Les blocs du tableau de bord sous la ligne de flottaison (NFR-01, ADR-094) : ils ne se rendent,
 * et ne lisent leurs données, que lorsqu'ils deviennent visibles. L'observation commence une fois le
 * premier écran lu (plus aucune lecture en cours) : avant, ses cartes en chargement sont plus courtes,
 * et le bloc paraîtrait à l'écran alors qu'il ne l'est pas. Le premier écran ne paie que ce qu'il
 * montre : le quota de requêtes du compte (ADR-005 §9) n'est plus dépensé pour l'invisible.
 *
 * En attendant, le bloc réserve un écran de hauteur : ce qui le suit (guide, invitation à la
 * visite) est encore hors de l'écran quand le contenu arrive, et rien ne bouge sous les yeux.
 *
 * `isRequested` : le lien nomme ce que le bloc montre (`?onglet=widgets`, `?portfolio=`) ; il se
 * rend tout de suite, sans attendre qu'on le fasse défiler jusqu'à l'écran.
 */
export function DeferredSection({
  children,
  isRequested = false,
}: {
  children: ReactNode;
  isRequested?: boolean;
}) {
  const anchor = useRef<HTMLDivElement>(null);
  const fetchingCount = useIsFetching();
  const [isFirstViewRead, setIsFirstViewRead] = useState(false);
  // Une fois vrai, le reste : une lecture plus tard (cours, rafraîchissement) ne l'annule pas
  if (!isFirstViewRead && fetchingCount === 0) {
    setIsFirstViewRead(true);
  }
  const isNear = useIsNearViewport(anchor, VISIBLE_MARGIN_PX, isFirstViewRead);
  const isVisible = isRequested || isNear;
  return (
    <div
      ref={anchor}
      className={classNames("flex flex-col gap-6", !isVisible && "min-h-dvh")}
      data-deferred-section={isVisible ? "shown" : "waiting"}
    >
      {isVisible && children}
    </div>
  );
}
