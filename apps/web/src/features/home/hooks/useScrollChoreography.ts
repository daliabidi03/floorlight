import { type RefObject, useEffect } from "react";

import {
  HERO_FADED_AT,
  litRowCount,
  pageProgress,
  stageProgress,
  viewProgress,
} from "../utils/choreography";

/** Ce qui glisse pendant son passage dans l'écran : photos en parallaxe, ruban du résumé (EXT-93). */
const VIEW_ELEMENTS = "[data-view]";

/** Quatre décimales suffisent : au-delà, l'écran ne bouge pas d'un pixel. */
const PROGRESS_DIGITS = 4;

/** Écrit un attribut seulement s'il change : le DOM n'est touché qu'au changement. */
function setAttributeOnChange(element: HTMLElement, name: string, value: string | null) {
  if (element.getAttribute(name) === value) {
    return;
  }
  if (value === null) {
    element.removeAttribute(name);
  } else {
    element.setAttribute(name, value);
  }
}

/** Écrit une propriété CSS seulement si elle change. */
function setPropertyOnChange(element: HTMLElement, name: string, value: string) {
  if (element.style.getPropertyValue(name) !== value) {
    element.style.setProperty(name, value);
  }
}

/** Ce que chaque étage tire de sa progression, en plus de `--p`. */
function applyStageState(stage: HTMLElement, progress: number) {
  if (stage.dataset.stage === "markets") {
    setAttributeOnChange(stage, "data-lit", String(litRowCount(progress)));
  }
  if (stage.dataset.stage === "hero") {
    setAttributeOnChange(stage, "data-faded", progress >= HERO_FADED_AT ? "" : null);
  }
}

/**
 * Le seul gestionnaire de défilement de l'accueil (ADR-063 D2) : à chaque image, au plus une mesure
 * de chaque étage épinglé (`[data-stage]`), puis l'écriture de sa progression `--p` ; la barre de
 * progression (`[data-page-progress]`) reçoit `--page-p` ; chaque élément `[data-view]` (photo en
 * parallaxe, ruban du résumé, bandeau du pied de page), son passage dans l'écran `--v` (EXT-93).
 * Ces derniers sont cherchés à chaque image : ils arrivent avec leurs données, ou hors de la page
 * (pied de page). Tout le reste est calculé par le CSS.
 * Avec moins d'animations, rien n'est écouté : les étages sont des sections ordinaires. Les étages
 * arrivés avec la suite de la page (`contentVersion`) sont mesurés à leur tour.
 */
export function useScrollChoreography(
  root: RefObject<HTMLElement | null>,
  isEnabled: boolean,
  contentVersion = 0,
) {
  useEffect(() => {
    const element = root.current;
    if (element === null || !isEnabled) {
      return undefined;
    }
    const stages = [...element.querySelectorAll<HTMLElement>("[data-stage]")];
    const rail = element.querySelector<HTMLElement>("[data-page-progress]");
    let frame = 0;

    function update() {
      frame = 0;
      const viewportHeight = window.innerHeight;
      // Toutes les mesures d'abord, toutes les écritures ensuite : aucune mise en page forcée
      const progresses = stages.map((stage) => {
        const box = stage.getBoundingClientRect();
        return stageProgress(box.top, box.height, viewportHeight);
      });
      const views = [...document.querySelectorAll<HTMLElement>(VIEW_ELEMENTS)];
      const passages = views.map((view) => {
        const box = view.getBoundingClientRect();
        return viewProgress(box.top, box.height, viewportHeight);
      });
      const page = pageProgress(
        window.scrollY,
        document.documentElement.scrollHeight,
        viewportHeight,
      );
      stages.forEach((stage, index) => {
        const progress = progresses[index] ?? 0;
        setPropertyOnChange(stage, "--p", progress.toFixed(PROGRESS_DIGITS));
        applyStageState(stage, progress);
      });
      if (rail !== null) {
        setPropertyOnChange(rail, "--page-p", page.toFixed(PROGRESS_DIGITS));
      }
      views.forEach((view, index) => {
        setPropertyOnChange(view, "--v", (passages[index] ?? 0).toFixed(PROGRESS_DIGITS));
      });
    }

    function schedule() {
      if (frame === 0) {
        frame = window.requestAnimationFrame(update);
      }
    }

    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    // Une section qui grandit à l'arrivée de ses données change la course de la page
    const resizes = new ResizeObserver(schedule);
    resizes.observe(element);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      resizes.disconnect();
      window.cancelAnimationFrame(frame);
      for (const view of document.querySelectorAll<HTMLElement>(VIEW_ELEMENTS)) {
        view.style.removeProperty("--v");
      }
    };
  }, [root, isEnabled, contentVersion]);
}
