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

/**
 * Attend les polices dont la formule dessinée a besoin (KaTeX_Main, KaTeX_Math, KaTeX_Size2…).
 * Montrée avant leur arrivée, elle serait d'abord écrite dans une police de remplacement, puis
 * ses symboles bougeraient à l'arrivée des vraies : un décalage visible (NFR-02).
 */
async function waitForFonts(drawn: HTMLElement) {
  const fonts = new Set<string>();
  for (const element of drawn.querySelectorAll<HTMLElement>(".katex-html *")) {
    const style = getComputedStyle(element);
    fonts.add(`${style.fontStyle} ${style.fontWeight} 1em ${style.fontFamily}`);
  }
  await Promise.all([...fonts].map((font) => document.fonts.load(font)));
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
 * d'écran). La place est réservée par sa version en texte simple, remplacée une fois KaTeX et
 * les polices de la formule chargés, à l'approche de la formule.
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
        if (!isCurrent || target.current === null) {
          return false;
        }
        // Dessinée cachée, montrée une fois ses polices arrivées
        katex.render(tex, target.current, { displayMode: true, output: "htmlAndMathml" });
        return waitForFonts(target.current).then(() => true);
      })
      .then((isRendered) => {
        if (isRendered && isCurrent) {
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

  // Même hauteur avant et après le dessin : remplacer le texte simple par la formule ne pousse rien
  // (sans les marges de KaTeX, une formule à fraction et racine mesure moins de 60 px). La feuille
  // de KaTeX est hors des couches de Tailwind : sa marge ne cède qu'à une déclaration importante.
  return (
    <div
      ref={frame}
      className={classNames("grid h-20 items-center overflow-x-auto text-lg", className)}
    >
      <div ref={target} hidden={state !== "drawn"} className="[&_.katex-display]:my-0!" />
      {state !== "drawn" && <p className="text-center font-numeric text-base">{plainText}</p>}
    </div>
  );
}
