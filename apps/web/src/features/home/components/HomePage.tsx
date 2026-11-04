import { lazy, Suspense, useRef } from "react";

import { useIsNearViewport } from "@/shared/lib/useIsNearViewport";
import { useIsPageIdle } from "@/shared/lib/useIsPageIdle";

import { HomeHero } from "./HomeHero";

const HomeMarkets = lazy(async () => ({ default: (await import("./HomeMarkets")).HomeMarkets }));

/** Le portail se prépare un peu avant d'entrer dans l'écran : le visiteur ne le voit pas arriver. */
const MARKETS_APPROACH_PX = 300;
const MARKETS_PLACEHOLDER = <div aria-busy="true" className="min-h-screen" />;

/**
 * Page d'accueil publique (refonte 2, ADR-022) : un portail de marché vivant. L'ouverture et ses
 * vrais chiffres d'abord ; puis le résumé des marchés, les marchés par classe, les actualités et ce
 * que Floorlight fait apprendre. Ce portail n'est chargé qu'à l'approche de l'écran, page au repos :
 * sur téléphone, il pesait sur l'affichage de l'ouverture sans être vu (ADR-030 D3). Le récit
 * « Comment fonctionne une salle de marché » est sur la page « Découvrir ».
 */
export function HomePage() {
  const portal = useRef<HTMLDivElement>(null);
  const isNear = useIsNearViewport(portal, MARKETS_APPROACH_PX);
  const isIdle = useIsPageIdle();
  return (
    <>
      <HomeHero />
      <div ref={portal}>
        {isNear && isIdle ? (
          <Suspense fallback={MARKETS_PLACEHOLDER}>
            <HomeMarkets />
          </Suspense>
        ) : (
          MARKETS_PLACEHOLDER
        )}
      </div>
    </>
  );
}
