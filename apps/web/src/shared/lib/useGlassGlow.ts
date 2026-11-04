import { useEffect } from "react";

const CAN_FOLLOW_POINTER = "(hover: hover) and (pointer: fine)";
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

/**
 * La lueur des cartes en verre suit la souris (ADR-030) : un seul écouteur pour tout l'écran, une
 * seule écriture par image, aucune mise à jour de React. Le dessin est dans global.css.
 */
export function useGlassGlow(): void {
  useEffect(() => {
    if (
      !window.matchMedia(CAN_FOLLOW_POINTER).matches ||
      window.matchMedia(REDUCED_MOTION).matches
    ) {
      return undefined;
    }
    let frame: number | null = null;
    let latest: PointerEvent | null = null;

    function paint() {
      frame = null;
      const target = latest?.target;
      const card = target instanceof Element ? target.closest<HTMLElement>(".surface-glass") : null;
      if (card === null || latest === null) {
        return;
      }
      const box = card.getBoundingClientRect();
      card.style.setProperty("--glow-x", `${String(latest.clientX - box.left)}px`);
      card.style.setProperty("--glow-y", `${String(latest.clientY - box.top)}px`);
    }

    function track(event: PointerEvent) {
      latest = event;
      frame ??= window.requestAnimationFrame(paint);
    }

    window.addEventListener("pointermove", track, { passive: true });
    return () => {
      window.removeEventListener("pointermove", track);
      if (frame !== null) {
        window.cancelAnimationFrame(frame);
      }
    };
  }, []);
}
