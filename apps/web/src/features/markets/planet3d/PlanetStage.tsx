import { lazy, Suspense, useEffect, useState } from "react";

import { whenPageIsIdle } from "@/shared/lib/when-page-is-idle";

import { canRenderGlobe } from "./webgl-support";

// three.js et les continents arrivent après le texte : ils ne retardent pas le premier affichage
const PlanetGlobe = lazy(async () => ({
  default: (await import("./PlanetGlobe")).PlanetGlobe,
}));
const PlanetBackdrop = lazy(async () => ({
  default: (await import("../components/PlanetBackdrop")).PlanetBackdrop,
}));

type Rendering = "waiting" | "globe" | "map";

/**
 * La planète : en 3D si le navigateur le permet, en carte 2D sinon (sans WebGL ni carte graphique).
 * Le choix attend le repos de la page, car créer un contexte WebGL pour le tester bloque le fil
 * principal : la place est réservée par le parent, rien ne bouge quand la planète arrive.
 */
export function PlanetStage({ className }: { className?: string }) {
  const [rendering, setRendering] = useState<Rendering>("waiting");
  useEffect(
    () =>
      whenPageIsIdle(() => {
        setRendering(canRenderGlobe() ? "globe" : "map");
      }),
    [],
  );
  return (
    <Suspense fallback={null}>
      {rendering === "globe" && <PlanetGlobe className={className ?? ""} />}
      {rendering === "map" && <PlanetBackdrop />}
    </Suspense>
  );
}
