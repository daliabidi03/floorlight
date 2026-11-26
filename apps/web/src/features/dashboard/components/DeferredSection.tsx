import { useIsFetching } from "@tanstack/react-query";
import { type ReactNode, useEffect, useRef, useState } from "react";

import { classNames } from "@/shared/lib/class-names";
import { useHasPainted } from "@/shared/lib/use-has-painted";
import { useIsNearViewport } from "@/shared/lib/useIsNearViewport";
import { Skeleton } from "@/shared/ui/Skeleton";

/** Chargé quand il devient visible, pas avant : rien sous la ligne de flottaison au premier écran. */
const VISIBLE_MARGIN_PX = 0;

/**
 * L'attente du premier écran est bornée : une lecture lente (un 504 au bout de 10 s, puis ses
 * nouvelles tentatives) ne laisse pas un bloc visible vide pendant une minute (EXT-241).
 */
const FIRST_VIEW_MAX_WAIT_MS = 2_000;

/**
 * Les blocs du tableau de bord sous la ligne de flottaison (NFR-01, ADR-094) : ils ne se rendent,
 * et ne lisent leurs données, que lorsqu'ils deviennent visibles. L'observation commence une fois le
 * premier écran lu (plus aucune lecture en cours) : avant, ses cartes en chargement sont plus courtes,
 * et le bloc paraîtrait à l'écran alors qu'il ne l'est pas. Le premier écran ne paie que ce qu'il
 * montre : le quota de requêtes du compte (ADR-005 §9) n'est plus dépensé pour l'invisible.
 *
 * En attendant, le bloc réserve un écran de hauteur, avec un squelette : ce qui le suit (guide,
 * invitation à la visite) est encore hors de l'écran quand le contenu arrive, rien ne bouge sous les
 * yeux, et un bloc déjà à l'écran dit qu'il se charge. L'attente du premier écran est bornée.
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
  // Au premier rendu, aucune lecture n'est encore partie (elles démarrent juste après) : « plus
  // aucune lecture » ne veut dire « premier écran lu » qu'une fois l'écran peint (EXT-241)
  const hasPainted = useHasPainted();
  const [isFirstViewRead, setIsFirstViewRead] = useState(false);
  // Une fois vrai, le reste : une lecture plus tard (cours, rafraîchissement) ne l'annule pas
  if (!isFirstViewRead && hasPainted && fetchingCount === 0) {
    setIsFirstViewRead(true);
  }
  useEffect(() => {
    if (isFirstViewRead) {
      return undefined;
    }
    const timer = setTimeout(() => {
      setIsFirstViewRead(true);
    }, FIRST_VIEW_MAX_WAIT_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [isFirstViewRead]);
  const isNear = useIsNearViewport(anchor, VISIBLE_MARGIN_PX, isFirstViewRead);
  const isVisible = isRequested || isNear;
  return (
    <div
      ref={anchor}
      className={classNames("flex flex-col gap-6", !isVisible && "min-h-dvh")}
      data-deferred-section={isVisible ? "shown" : "waiting"}
      aria-busy={isVisible ? undefined : true}
    >
      {isVisible ? children : <Skeleton className="h-72 w-full" />}
    </div>
  );
}
