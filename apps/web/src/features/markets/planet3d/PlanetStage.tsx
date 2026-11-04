import { lazy, Suspense, useMemo } from "react";

import { useIsPageIdle } from "@/shared/lib/useIsPageIdle";

import { usePlanetTurn } from "./usePlanetTurn";
import { canRenderGlobe } from "./webgl-support";

// three.js et les continents arrivent après le texte : ils ne retardent pas le premier affichage
const PlanetGlobe = lazy(async () => ({
  default: (await import("./PlanetGlobe")).PlanetGlobe,
}));
const PlanetBackdrop = lazy(async () => ({
  default: (await import("../components/PlanetBackdrop")).PlanetBackdrop,
}));

/**
 * La planète : en 3D si le navigateur le permet, en carte 2D sinon (sans WebGL ni carte graphique).
 * Le choix attend le repos de la page, car créer un contexte WebGL pour le tester bloque le fil
 * principal ; sur téléphone, il attend aussi le premier geste ou quelques secondes (`usePlanetTurn`).
 * La place est réservée par le parent : rien ne bouge quand la planète arrive.
 */
export function PlanetStage({ className }: { className?: string }) {
  const isIdle = useIsPageIdle();
  const isItsTurn = usePlanetTurn();
  const isReady = isIdle && isItsTurn;
  const isGlobePossible = useMemo(() => isReady && canRenderGlobe(), [isReady]);
  if (!isReady) {
    return null;
  }
  return (
    <Suspense fallback={null}>
      {isGlobePossible ? (
        <PlanetGlobe className={`planet-fade-in ${className ?? ""}`} />
      ) : (
        <PlanetBackdrop />
      )}
    </Suspense>
  );
}
