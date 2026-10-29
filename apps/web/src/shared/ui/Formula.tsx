import { useEffect, useRef, useState } from "react";

import { classNames } from "@/shared/lib/class-names";

/** KaTeX et sa feuille de style (polices en font-display: swap) : chargés avec la première formule. */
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
 * d'écran). La place est réservée par sa version en texte simple, remplacée une fois KaTeX chargé.
 */
export function Formula({ tex, plainText, className }: FormulaProps) {
  const target = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"loading" | "drawn" | "failed">("loading");

  useEffect(() => {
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
  }, [tex]);

  return (
    <div className={classNames("min-h-16 overflow-x-auto text-lg", className)}>
      <div ref={target} hidden={state !== "drawn"} />
      {state !== "drawn" && (
        <p className="flex min-h-16 items-center justify-center font-numeric text-base">
          {plainText}
        </p>
      )}
    </div>
  );
}
