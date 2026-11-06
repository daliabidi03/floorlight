import { lazy, type ReactNode, Suspense, useMemo } from "react";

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
 * Le cadre reste à sa taille dans tous les états (attente, chargement, carte de repli) : rien ne
 * bouge quand la planète arrive ; sans cadre, la place est réservée par le parent.
 */
export function PlanetStage({
  className,
  focusLongitude,
  label,
  fallback,
  frameClassName,
}: {
  className?: string;
  focusLongitude?: number;
  label?: string;
  /** Ce qui remplace le globe sans WebGL ; par défaut, la carte décorative. */
  fallback?: ReactNode;
  /** Classes d'un cadre de verre autour du globe, seulement quand il s'affiche. */
  frameClassName?: string;
}) {
  const isIdle = useIsPageIdle();
  const isItsTurn = usePlanetTurn();
  const isReady = isIdle && isItsTurn;
  const isGlobePossible = useMemo(() => isReady && canRenderGlobe(), [isReady]);
  const waitingFrame =
    frameClassName === undefined ? null : (
      <div aria-hidden="true" className={frameClassName}>
        <div className="prism-ring" />
        <div className="sphere-core" />
        <div className="sphere-glass" />
      </div>
    );
  if (!isReady) {
    return waitingFrame;
  }
  if (!isGlobePossible) {
    const flatMap = fallback ?? <PlanetBackdrop />;
    return (
      <Suspense fallback={waitingFrame}>
        {frameClassName === undefined ? (
          flatMap
        ) : (
          <div className={`${frameClassName} flex items-center`}>{flatMap}</div>
        )}
      </Suspense>
    );
  }
  const globe = (
    <PlanetGlobe
      className={`planet-fade-in ${className ?? ""}`}
      {...(focusLongitude === undefined ? {} : { focusLongitude })}
      {...(label === undefined ? {} : { label })}
    />
  );
  return (
    <Suspense fallback={waitingFrame}>
      {frameClassName === undefined ? (
        globe
      ) : (
        <div className={frameClassName}>
          <div aria-hidden="true" className="prism-ring" />
          <div aria-hidden="true" className="sphere-core" />
          {globe}
          <div aria-hidden="true" className="sphere-glass" />
        </div>
      )}
    </Suspense>
  );
}
