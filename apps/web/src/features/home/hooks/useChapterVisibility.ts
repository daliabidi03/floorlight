import { useInView } from "motion/react";
import { useRef } from "react";

/** La marge d'approche, telle que Motion l'attend (« 100% 0px 100% 0px »). */
type NearMargin = NonNullable<Parameters<typeof useInView>[1]>["margin"];

/** Une démonstration se prépare un écran avant d'être vue : ses données sont là à son arrivée. */
const NEAR_MARGIN = "100% 0px 100% 0px";

/**
 * Où en est un chapitre (ADR-015 D8) : `isNear` devient vrai une fois, un écran avant qu'il
 * n'apparaisse (ses requêtes partent alors ; une autre marge peut être donnée) ; `isVisible` suit sa présence à l'écran (les
 * animations en continu s'arrêtent quand il en sort).
 */
export function useChapterVisibility(nearMargin: NearMargin = NEAR_MARGIN) {
  const ref = useRef<HTMLElement>(null);
  const isNear = useInView(ref, { once: true, margin: nearMargin });
  const isVisible = useInView(ref);
  return { ref, isNear, isVisible };
}
