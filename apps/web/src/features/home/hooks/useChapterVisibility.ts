import { useInView } from "motion/react";
import { useRef } from "react";

/** Une démonstration se prépare un écran avant d'être vue : ses données sont là à son arrivée. */
const NEAR_MARGIN = "100% 0px 100% 0px";

/**
 * Où en est un chapitre (ADR-015 D8) : `isNear` devient vrai une fois, un écran avant qu'il
 * n'apparaisse (ses requêtes partent alors) ; `isVisible` suit sa présence à l'écran (les
 * animations en continu s'arrêtent quand il en sort).
 */
export function useChapterVisibility() {
  const ref = useRef<HTMLElement>(null);
  const isNear = useInView(ref, { once: true, margin: NEAR_MARGIN });
  const isVisible = useInView(ref);
  return { ref, isNear, isVisible };
}
