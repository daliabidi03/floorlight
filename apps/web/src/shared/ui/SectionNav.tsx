import { useMotionValueEvent, useScroll } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";

import { classNames } from "@/shared/lib/class-names";

export interface NavSection {
  /** L'ancre de la section dans la page (« securite » pour « /profile#securite »). */
  id: string;
  title: string;
}

/** La ligne de lecture : une section devient la section en cours quand son début la passe. */
const READING_LINE = 0.3;

/**
 * La section en cours : la dernière dont le début a passé la ligne de lecture (30 % de la hauteur
 * de l'écran). Calculée à partir du défilement de Motion, le seul gestionnaire de défilement de
 * l'application (EXT-109) ; une ancre courte (le titre du quiz) reste en cours tant qu'on lit ce qui
 * la suit. Rien avant la première section.
 */
function useCurrentSection(sections: readonly NavSection[]): string | null {
  const [current, setCurrent] = useState<string | null>(null);
  const { scrollY } = useScroll();
  const measure = useCallback(() => {
    const line = window.innerHeight * READING_LINE;
    let passed: string | null = null;
    for (const section of sections) {
      const element = document.getElementById(section.id);
      if (element !== null && element.getBoundingClientRect().top <= line) {
        passed = section.id;
      }
    }
    setCurrent(passed);
  }, [sections]);
  useMotionValueEvent(scrollY, "change", measure);
  // Première mesure à l'image suivante (une page ouverte sur une ancre est déjà défilée)
  useEffect(() => {
    const frame = requestAnimationFrame(measure);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [measure]);
  return current;
}

/**
 * La navigation des sections d'une page longue (EXT-109) : collée en haut pendant le défilement,
 * elle montre où l'on est et mène à chaque section par son ancre. Un fond plein (aucun flou), un
 * filet dessous ; la section en cours est marquée pour tous (`aria-current`), pas seulement par la
 * couleur.
 */
export function SectionNav({
  label,
  sections,
  isNumbered = false,
  topClassName = "top-0",
}: {
  label: string;
  sections: readonly NavSection[];
  /** Un parcours dans l'ordre (les étapes d'une leçon) : chaque section porte son rang. */
  isNumbered?: boolean;
  /** Où elle se colle : sous l'en-tête du site sur la partie publique. */
  topClassName?: string;
}) {
  const current = useCurrentSection(sections);
  const list = useRef<HTMLUListElement>(null);
  // Sur un téléphone, la liste défile en largeur : l'étape en cours y reste visible, sans faire
  // bouger la page (le défilement de la liste seule)
  useEffect(() => {
    const strip = list.current;
    const link = strip?.querySelector<HTMLElement>("[aria-current]");
    if (strip === null || link === null || link === undefined) {
      return;
    }
    const isOutside =
      link.offsetLeft < strip.scrollLeft ||
      link.offsetLeft + link.offsetWidth > strip.scrollLeft + strip.clientWidth;
    if (isOutside) {
      strip.scrollLeft = link.offsetLeft - strip.clientWidth / 3;
    }
  }, [current]);
  return (
    <nav
      aria-label={label}
      data-section-nav=""
      // D'un bord à l'autre du contenu : la marge de la page, 16 puis 24 px (EXT-242)
      className={classNames(
        "sticky z-20 -mx-4 border-b border-border bg-bg px-4 md:-mx-6 md:px-6",
        topClassName,
      )}
    >
      <ul ref={list} className="relative flex gap-x-6 overflow-x-auto text-sm">
        {sections.map((section, index) => {
          const isCurrent = section.id === current;
          return (
            <li key={section.id} className="shrink-0">
              <a
                href={`#${section.id}`}
                aria-current={isCurrent ? "location" : undefined}
                className={classNames(
                  "-mb-px inline-flex min-h-(--control-md) items-center border-b-2 underline-offset-4 hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                  isCurrent ? "border-accent text-text" : "border-transparent text-text-muted",
                )}
              >
                {isNumbered && (
                  <span className="mr-2 font-numeric text-xs text-text-muted">
                    {String(index + 1)}
                  </span>
                )}
                {section.title}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
