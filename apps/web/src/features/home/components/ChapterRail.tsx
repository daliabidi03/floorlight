import { classNames } from "@/shared/lib/class-names";

import { useActiveChapter } from "../hooks/useActiveChapter";
import { CHAPTERS } from "../utils/chapters";

/**
 * Colonne des chapitres (ADR-015 D1), sur grand écran : le numéro de chaque chapitre, le chapitre
 * en cours allumé et nommé ; chaque numéro mène à son chapitre.
 */
export function ChapterRail() {
  const active = useActiveChapter();
  return (
    <nav
      aria-label="Chapitres de la page"
      className="fixed top-1/2 right-3 z-20 hidden -translate-y-1/2 2xl:block"
    >
      <ol className="flex flex-col gap-1">
        {CHAPTERS.map(({ id, number, title }) => {
          const isActive = id === active;
          return (
            <li key={id}>
              <a
                href={`#${id}`}
                aria-current={isActive ? "location" : undefined}
                className={classNames(
                  "group flex min-h-10 items-center justify-end gap-2 rounded-field px-2 font-numeric text-xs",
                  isActive ? "text-accent-text" : "text-text-muted hover:text-text",
                )}
              >
                <span
                  className={classNames(
                    "max-w-48 truncate text-right transition-opacity duration-[var(--duration-standard)]",
                    isActive
                      ? "opacity-100"
                      : "sr-only group-hover:not-sr-only group-focus-visible:not-sr-only",
                  )}
                >
                  {title}
                </span>
                <span aria-hidden="true">{number}</span>
                <span
                  aria-hidden="true"
                  className={classNames(
                    "h-px transition-[width] duration-[var(--duration-standard)]",
                    isActive ? "w-6 bg-accent" : "w-3 bg-border",
                  )}
                />
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
