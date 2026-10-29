import { useInView } from "motion/react";
import { useEffect, useRef, useState } from "react";

import { classNames } from "@/shared/lib/class-names";

/** KaTeX et sa feuille de style (polices en font-display: swap) : chargés avec la première formule. */
/** Chargé un peu avant que la formule n'apparaisse : rien ne pèse sur le chargement de la page. */
const NEAR_MARGIN = "50% 0px 50% 0px";

async function loadKatex() {
  const [katex] = await Promise.all([import("katex"), import("katex/dist/katex-swap.min.css")]);
  return katex.default;
}

interface FormulaProps {
  /** La formule en TeX. */
  tex: string;
  /** La même formule en texte simple : affichée pendant le chargement, et si KaTeX échoue. */
  plainText: string;
  className?: string;
}

/**
 * Formule mathématique (ADR-015 D7), dessinée par KaTeX en HTML et en MathML (lu par les lecteurs
 * d'écran). La place est réservée par sa version en texte simple, remplacée une fois KaTeX chargé,
 * à l'approche de la formule.
 */
export function Formula({ tex, plainText, className }: FormulaProps) {
  const frame = useRef<HTMLDivElement>(null);
  const target = useRef<HTMLDivElement>(null);
  const isNear = useInView(frame, { once: true, margin: NEAR_MARGIN });
  const [state, setState] = useState<"loading" | "drawn" | "failed">("loading");

  useEffect(() => {
    if (!isNear) {
      return undefined;
    }
    let isCurrent = true;
    loadKatex()
      .then((katex) => {
        if (isCurrent && target.current !== null) {
          katex.render(tex, target.current, { displayMode: true, output: "htmlAndMathml" });
          setState("drawn");
        }
      })
      .catch(() => {
        // Réseau coupé pendant le chargement, ou formule invalide : le texte simple reste affiché
        if (isCurrent) {
          setState("failed");
        }
      });
    return () => {
      isCurrent = false;
    };
  }, [tex, isNear]);

  return (
    <div ref={frame} className={classNames("min-h-16 overflow-x-auto text-lg", className)}>
      <div ref={target} hidden={state !== "drawn"} />
      {state !== "drawn" && (
        <p className="flex min-h-16 items-center justify-center font-numeric text-base">
          {plainText}
        </p>
      )}
    </div>
  );
}
