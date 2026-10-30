import { Stagger, StaggerItem } from "@/shared/ui/motion/Stagger";

import { CHAPTERS } from "../utils/chapters";

/** Sommaire du récit (ADR-015 D1) : chaque chapitre, son numéro et son titre, à un clic. */
export function ChapterContents() {
  return (
    <nav aria-labelledby="contents-title" className="mt-4">
      <h2
        id="contents-title"
        className="font-numeric text-xs font-normal tracking-widest text-text-muted uppercase"
      >
        Sommaire
      </h2>
      <Stagger
        isOnView
        as="ol"
        className="mt-3 grid grid-cols-1 border-t border-border sm:grid-cols-2 lg:grid-cols-4"
      >
        {CHAPTERS.slice(1).map(({ id, number, title }) => (
          <StaggerItem as="li" key={id} className="border-b border-border">
            <a
              href={`#${id}`}
              className="group flex min-h-14 items-baseline gap-3 py-3 pr-3 text-sm text-text hover:text-accent-text"
            >
              <span className="font-numeric text-xs text-accent-text">{number}</span>
              <span className="group-hover:underline">{title}</span>
            </a>
          </StaggerItem>
        ))}
      </Stagger>
    </nav>
  );
}
