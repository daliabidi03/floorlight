import { lazy, Suspense } from "react";

import { useSmoothScroll } from "@/shared/lib/use-smooth-scroll";

import { ChapterRail } from "./ChapterRail";
import { DiscoverClosing } from "./DiscoverClosing";
import { OpeningChapter } from "./OpeningChapter";
import { ScrollProgress } from "./ScrollProgress";

const HomeStory = lazy(async () => ({ default: (await import("./HomeStory")).HomeStory }));

/**
 * Page « Découvrir » (ADR-015, refonte 2) : « Comment fonctionne une salle de marché », un récit
 * en chapitres numérotés, chacun avec sa démonstration vivante alimentée par l'API réelle.
 * L'ouverture s'affiche d'abord ; la suite du récit arrive juste après, sous la planète.
 */
export function DiscoverPage() {
  useSmoothScroll();
  return (
    <>
      <ScrollProgress />
      <ChapterRail />
      <OpeningChapter />
      <Suspense fallback={<div aria-busy="true" className="min-h-screen" />}>
        <HomeStory />
      </Suspense>
      <DiscoverClosing />
    </>
  );
}
