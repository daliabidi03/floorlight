import { useReducedMotion } from "motion/react";
import { lazy, Suspense, useCallback, useRef, useState } from "react";

import "../home.css";
import { useHomeMark } from "../hooks/useHomeMark";
import { useRevealObserver } from "../hooks/useRevealObserver";
import { useScrollChoreography } from "../hooks/useScrollChoreography";
import { HeroStage } from "./HeroStage";
import { ProductStage } from "./ProductStage";

/** La suite de la page, dans un script à part : le premier écran n'en paie pas le poids (ADR-063 D10). */
const HomeBelowFold = lazy(async () => ({
  default: (await import("./HomeBelowFold")).HomeBelowFold,
}));

/**
 * Page d'accueil publique, « scroll-chorégraphiée » (ADR-063, ADR-116) : la promesse, l'application qui
 * monte et se laisse regarder de près, puis des étages épinglés (les quatre marchés, la Tunisie, la
 * nuit) entre des bandes ordinaires. Un seul gestionnaire de défilement écrit les valeurs animées, un
 * seul IntersectionObserver fait apparaître les éléments. Avec moins d'animations : des sections
 * ordinaires, sans épinglage ni mots découpés.
 */
export function HomePage() {
  const root = useRef<HTMLDivElement>(null);
  const isMoving = useReducedMotion() !== true;
  useHomeMark();
  // Chaque arrivée de la suite de la page relance la mesure des étages
  const [contentVersion, setContentVersion] = useState(0);
  const onBelowFoldReady = useCallback(() => {
    setContentVersion((version) => version + 1);
  }, []);
  useRevealObserver(isMoving);
  useScrollChoreography(root, isMoving, contentVersion);
  return (
    <div ref={root} className="didone">
      <div aria-hidden="true" data-page-progress="" className="d-rail" />
      <HeroStage />
      <ProductStage />
      <Suspense fallback={null}>
        <HomeBelowFold onReady={onBelowFoldReady} />
      </Suspense>
    </div>
  );
}
