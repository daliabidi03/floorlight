import { m, useReducedMotion, type Variants } from "motion/react";
import { Fragment } from "react";

import { DURATION, EASE, REDUCED_FADE, STAGGER_STEP } from "./motion-tokens";

const ELEMENTS = { h1: m.h1, h2: m.h2, p: m.p } as const;

const CONTAINER: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: STAGGER_STEP } },
};

/** Chaque mot monte de sous sa ligne, comme sorti d'une fente : il était caché par son masque. */
const WORD: Variants = {
  hidden: { y: "110%" },
  visible: { y: "0%", transition: { duration: DURATION.ample, ease: [...EASE.emphasized] } },
};

const REDUCED_WORD: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: REDUCED_FADE } },
};

interface MaskRevealProps {
  text: string;
  as?: keyof typeof ELEMENTS;
  id?: string;
  className?: string;
  /** Au chargement de la page (titre principal) plutôt qu'à l'entrée dans l'écran. */
  isImmediate?: boolean;
}

/**
 * Révélation par masque (ADR-015) : les mots d'un titre montent l'un après l'autre de derrière leur
 * ligne, 40 ms d'écart, en 420 ms. La place du texte est fixée dès le départ (aucun décalage).
 * Les lecteurs d'écran lisent la phrase entière, une seule fois ; avec moins d'animations, un
 * fondu court.
 */
export function MaskReveal({
  text,
  as = "h2",
  id,
  className,
  isImmediate = false,
}: MaskRevealProps) {
  const isReduced = useReducedMotion() === true;
  const Element = ELEMENTS[as];
  const words = text.split(" ");
  const trigger = isImmediate
    ? { animate: "visible" }
    : { whileInView: "visible", viewport: { once: true, amount: 0.6 } };
  return (
    <Element id={id} className={className} variants={CONTAINER} initial="hidden" {...trigger}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {words.map((word, index) => (
          // Les mots d'une phrase fixe : leur rang est une clé stable
          <Fragment key={index}>
            {/* Le masque déborde en bas et en haut : ni les jambages (g, p) ni les accents des
                capitales (É) ne sont coupés */}
            <span className="-mt-[0.2em] -mb-[0.12em] inline-block overflow-hidden pt-[0.2em] pb-[0.12em] align-bottom">
              <m.span className="inline-block" variants={isReduced ? REDUCED_WORD : WORD}>
                {word}
              </m.span>
            </span>
            {index < words.length - 1 && " "}
          </Fragment>
        ))}
      </span>
    </Element>
  );
}
