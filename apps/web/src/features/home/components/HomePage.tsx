import { useReducedMotion } from "motion/react";
import { lazy, Suspense, useCallback, useRef, useState } from "react";

import "../home.css";
import { useHomeMark } from "../hooks/useHomeMark";
import { useRevealObserver } from "../hooks/useRevealObserver";
import { useScrollChoreography } from "../hooks/useScrollChoreography";
import { HeroStage } from "./HeroStage";

/** La suite de la page, dans un script à part : le premier écran n'en paie pas le poids (ADR-063 D10). */
const HomeBelowFold = lazy(async () => ({
  default: (await import("./HomeBelowFold")).HomeBelowFold,
}));

/**
 * Page d'accueil publique, « scroll-chorégraphiée » (ADR-063) : trois étages épinglés (l'ouverture,
 * la révélation du port de nuit, les quatre marchés) entre des bandes sur fonds alternés (la
 * phrase, le résumé des marchés, l'économie, « Ce que vous trouvez ici », les questions). Un seul gestionnaire de défilement écrit les
 * valeurs animées, un seul IntersectionObserver fait apparaître les éléments. Avec moins
 * d'animations : des sections ordinaires, sans épinglage ni mots découpés.
 */
export function HomePage() {
  const root = useRef<HTMLDivElement>(null);
  const isMoving = useReducedMotion() !== true;
  useHomeMark();
  // Chaque arrivée de la suite de la page relance la mesure des étages et l'observation
  const [contentVersion, setContentVersion] = useState(0);
  const onBelowFoldReady = useCallback(() => {
    setContentVersion((version) => version + 1);
  }, []);
  useRevealObserver(isMoving, contentVersion);
  useScrollChoreography(root, isMoving, contentVersion);
  return (
    <div ref={root} className="didone">
      <div aria-hidden="true" data-page-progress="" className="d-rail" />
      <HeroStage />
      <Suspense fallback={null}>
        <HomeBelowFold onReady={onBelowFoldReady} />
      </Suspense>
    </div>
  );
}
