import { useEffect, useState } from "react";

const MARGIN = 6;

interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

/**
 * Le cadre lumineux posé sur l'élément expliqué. Il ne cache rien et ne reçoit aucun clic : la page
 * reste utilisable pendant la visite. Purement visuel : le texte de l'étape dit tout.
 */
export function TourSpotlight({ selector, stepId }: { selector: string; stepId: string }) {
  const [box, setBox] = useState<Box | null>(null);
  useEffect(() => {
    const measure = () => {
      const element = document.querySelector(selector);
      if (element === null) {
        setBox(null);
        return;
      }
      const rect = element.getBoundingClientRect();
      setBox({
        top: rect.top - MARGIN,
        left: rect.left - MARGIN,
        width: rect.width + 2 * MARGIN,
        height: rect.height + 2 * MARGIN,
      });
    };
    const observer = new MutationObserver(measure);
    observer.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    measure();
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [selector, stepId]);
  if (box === null) {
    return null;
  }
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed z-40 rounded-field ring-2 ring-accent"
      style={box}
    />
  );
}
