import { lazy, Suspense } from "react";

import { useSmoothScroll } from "@/shared/lib/use-smooth-scroll";

import { ChapterRail } from "./ChapterRail";
import { OpeningChapter } from "./OpeningChapter";
import { ScrollProgress } from "./ScrollProgress";
import { TradingFloorClosing } from "./TradingFloorClosing";

const HomeStory = lazy(async () => ({ default: (await import("./HomeStory")).HomeStory }));

/**
 * « Comment fonctionne une salle de marché » (ADR-015, ADR-042 D2) : un récit en chapitres
 * numérotés, chacun avec sa démonstration vivante alimentée par l'API réelle. L'ouverture s'affiche
 * d'abord, la suite du récit arrive juste après. La présentation de Floorlight est sur « Découvrir ».
 */
export function TradingFloorPage() {
  useSmoothScroll();
  return (
    <>
      <ScrollProgress />
      <ChapterRail />
      <OpeningChapter />
      <Suspense fallback={<div aria-busy="true" className="min-h-screen" />}>
        <HomeStory />
      </Suspense>
      <TradingFloorClosing />
    </>
  );
}
