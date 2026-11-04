import { m, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";
import { type ReactNode, useEffect } from "react";

const SPRING = { stiffness: 60, damping: 18, mass: 0.6 };

interface GlassParallaxProps {
  /** Déplacement maximal de la vitre, en pixels : plus elle est grande, plus elle est « proche ». */
  depth: number;
  className?: string;
  children: ReactNode;
}

/** Une vitre qui suit légèrement la souris : les plans se décalent, comme devant un instrument. */
export function GlassParallax({ depth, className, children }: GlassParallaxProps) {
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const x = useSpring(
    useTransform(pointerX, (value) => value * depth),
    SPRING,
  );
  const y = useSpring(
    useTransform(pointerY, (value) => value * depth),
    SPRING,
  );
  const isReduced = useReducedMotion() === true;
  useEffect(() => {
    if (isReduced) {
      return undefined;
    }
    function follow(event: PointerEvent) {
      if (event.pointerType === "mouse") {
        pointerX.set(event.clientX / window.innerWidth - 0.5);
        pointerY.set(event.clientY / window.innerHeight - 0.5);
      }
    }
    window.addEventListener("pointermove", follow, { passive: true });
    return () => {
      window.removeEventListener("pointermove", follow);
    };
  }, [isReduced, pointerX, pointerY]);
  return (
    <m.div className={className} style={isReduced ? {} : { x, y }}>
      {children}
    </m.div>
  );
}
