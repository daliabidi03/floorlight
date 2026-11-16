import { m, useReducedMotion, useScroll, useSpring } from "motion/react";
import { useEffect, useState } from "react";
import { useLocation } from "react-router";

/** Une page est longue au-delà de deux écrans : en dessous, la barre n'apprendrait rien. */
const LONG_PAGE_SCREENS = 2;

/** Vrai si la page ouverte fait plus de deux écrans ; relu quand elle change de taille ou d'adresse. */
function useIsLongPage(): boolean {
  const { pathname } = useLocation();
  const [isLong, setIsLong] = useState(false);
  useEffect(() => {
    const measure = () => {
      setIsLong(document.documentElement.scrollHeight > LONG_PAGE_SCREENS * window.innerHeight);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(document.body);
    return () => {
      observer.disconnect();
    };
  }, [pathname]);
  return isLong;
}

/**
 * La barre de progression des pages longues (EXT-109) : un filet d'or en haut de l'écran, qui
 * avance avec la lecture. Le défilement passe par Motion (`useScroll`), le seul gestionnaire de
 * défilement de l'application ; une transformation seulement, hors de React. Avec moins
 * d'animations, la barre suit le défilement sans ressort.
 */
export function ReadingProgress() {
  const isLong = useIsLongPage();
  const isReduced = useReducedMotion() === true;
  const { scrollYProgress } = useScroll();
  const smooth = useSpring(scrollYProgress, { stiffness: 140, damping: 30, restDelta: 0.001 });
  if (!isLong) {
    return null;
  }
  return (
    <m.div
      aria-hidden="true"
      data-reading-progress=""
      className="pointer-events-none fixed inset-x-0 top-0 z-40 h-0.5 origin-left bg-accent"
      style={{ scaleX: isReduced ? scrollYProgress : smooth }}
    />
  );
}
