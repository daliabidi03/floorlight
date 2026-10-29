import { lazy, Suspense } from "react";

import { useSmoothScroll } from "@/shared/lib/use-smooth-scroll";

import { ChapterRail } from "./ChapterRail";
import { OpeningChapter } from "./OpeningChapter";
import { ScrollProgress } from "./ScrollProgress";

const HomeStory = lazy(async () => ({ default: (await import("./HomeStory")).HomeStory }));

/**
 * Page d'accueil publique (ADR-015) : « Comment fonctionne une salle de marché », un récit en huit
 * chapitres numérotés, chacun avec sa démonstration vivante alimentée par l'API réelle.
 * L'ouverture s'affiche d'abord ; la suite du récit arrive juste après, sous la planète (aucun
 * décalage de ce qui est déjà à l'écran).
 */
export function HomePage() {
  useSmoothScroll();
  return (
    <>
      <ScrollProgress />
      <ChapterRail />
      <OpeningChapter />
      <Suspense fallback={<div aria-busy="true" className="min-h-screen" />}>
        <HomeStory />
      </Suspense>
    </>
  );
}
