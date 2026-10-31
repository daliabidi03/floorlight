import { lazy, Suspense } from "react";

import { HomeHero } from "./HomeHero";

const HomeMarkets = lazy(async () => ({ default: (await import("./HomeMarkets")).HomeMarkets }));

/**
 * Page d'accueil publique (refonte 2, ADR-022) : un portail de marché vivant. L'ouverture et ses
 * vrais chiffres d'abord ; puis le résumé des marchés, les marchés par classe, les actualités et ce
 * que Floorlight fait apprendre. Le récit « Comment fonctionne une salle de marché » est sur la page
 * « Découvrir ».
 */
export function HomePage() {
  return (
    <>
      <HomeHero />
      <Suspense fallback={<div aria-busy="true" className="min-h-screen" />}>
        <HomeMarkets />
      </Suspense>
    </>
  );
}
