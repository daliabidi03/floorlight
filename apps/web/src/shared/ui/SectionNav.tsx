import { useEffect, useState } from "react";

import { classNames } from "@/shared/lib/class-names";

export interface NavSection {
  /** L'ancre de la section dans la page (« securite » pour « /profile#securite »). */
  id: string;
  title: string;
}

/**
 * La bande où une section compte comme lue : entre 30 % et 40 % de la hauteur de l'écran, là où
 * l'œil se pose. Une section y entre, elle devient la section en cours.
 */
const READING_BAND = "-30% 0px -60% 0px";

/** La section en cours de lecture, d'après un observateur d'intersection (pas de gestionnaire de défilement). */
function useCurrentSection(sections: readonly NavSection[]): string | null {
  const [current, setCurrent] = useState<string | null>(null);
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") {
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const entered = entries.find((entry) => entry.isIntersecting);
        if (entered !== undefined) {
          setCurrent(entered.target.id);
        }
      },
      { rootMargin: READING_BAND },
    );
    for (const section of sections) {
      const element = document.getElementById(section.id);
      if (element !== null) {
        observer.observe(element);
      }
    }
    return () => {
      observer.disconnect();
    };
  }, [sections]);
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
}: {
  label: string;
  sections: readonly NavSection[];
}) {
  const current = useCurrentSection(sections);
  return (
    <nav
      aria-label={label}
      data-section-nav=""
      className="sticky top-0 z-20 -mx-4 border-b border-border bg-bg px-4 md:-mx-6 md:px-6 lg:-mx-8 lg:px-8"
    >
      <ul className="flex gap-x-6 overflow-x-auto text-sm">
        {sections.map((section) => {
          const isCurrent = section.id === current;
          return (
            <li key={section.id} className="shrink-0">
              <a
                href={`#${section.id}`}
                aria-current={isCurrent ? "location" : undefined}
                className={classNames(
                  "-mb-px inline-flex min-h-11 items-center border-b-2 underline-offset-4 hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                  isCurrent ? "border-accent text-text" : "border-transparent text-text-muted",
                )}
              >
                {section.title}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
