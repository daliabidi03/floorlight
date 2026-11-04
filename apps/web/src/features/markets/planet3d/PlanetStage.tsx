import { lazy, Suspense, useState } from "react";

import { canRenderGlobe } from "./webgl-support";

// three.js et les continents arrivent après le texte : ils ne retardent pas le premier affichage
const PlanetGlobe = lazy(async () => ({
  default: (await import("./PlanetGlobe")).PlanetGlobe,
}));
const PlanetBackdrop = lazy(async () => ({
  default: (await import("../components/PlanetBackdrop")).PlanetBackdrop,
}));

/** La planète : en 3D si le navigateur le permet, en carte 2D sinon (sans WebGL ni carte graphique). */
export function PlanetStage({ className }: { className?: string }) {
  const [isGlobePossible] = useState(canRenderGlobe);
  return (
    <Suspense fallback={null}>
      {isGlobePossible ? <PlanetGlobe className={className ?? ""} /> : <PlanetBackdrop />}
    </Suspense>
  );
}
