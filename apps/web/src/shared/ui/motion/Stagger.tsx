import { m, useReducedMotion, type Variants } from "motion/react";
import type { ReactNode } from "react";

import { DURATION, EASE, REDUCED_FADE, RISE_DISTANCE, STAGGER_STEP } from "./motion-tokens";

const ELEMENTS = { div: m.div, ul: m.ul, ol: m.ol, li: m.li, section: m.section } as const;
type Element = keyof typeof ELEMENTS;

const CONTAINER: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: STAGGER_STEP } },
};

interface StaggerProps {
  children: ReactNode;
  as?: Exclude<Element, "li">;
  className?: string;
  /** Nom accessible d'une liste (aria-label). */
  label?: string;
  /** À son entrée dans l'écran plutôt qu'au chargement (contenu sous la ligne de flottaison). */
  isOnView?: boolean;
}

/** Cascade : ses éléments (StaggerItem) apparaissent l'un après l'autre, 40 ms d'écart. */
export function Stagger({
  children,
  as = "div",
  className,
  label,
  isOnView = false,
}: StaggerProps) {
  const Container = ELEMENTS[as];
  const trigger = isOnView
    ? { whileInView: "visible", viewport: { once: true, amount: 0.2 } }
    : { animate: "visible" };
  return (
    <Container
      className={className}
      aria-label={label}
      variants={CONTAINER}
      initial="hidden"
      {...trigger}
    >
      {children}
    </Container>
  );
}

interface StaggerItemProps {
  children: ReactNode;
  as?: Element;
  className?: string;
}

/** Un élément d'une cascade : fondu et montée de 8 px ; un fondu court avec moins d'animations. */
export function StaggerItem({ children, as = "div", className }: StaggerItemProps) {
  const isReduced = useReducedMotion() === true;
  const Item = ELEMENTS[as];
  const variants: Variants = {
    hidden: { opacity: 0, y: isReduced ? 0 : RISE_DISTANCE },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: isReduced ? REDUCED_FADE : DURATION.standard, ease: [...EASE.enter] },
    },
  };
  return (
    <Item className={className} variants={variants}>
      {children}
    </Item>
  );
}
