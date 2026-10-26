import { Info } from "lucide-react";
import { Popover } from "radix-ui";
import { Link } from "react-router";

export interface InfoBubbleProps {
  /** Le terme expliqué, ex. « VaR 95 % à 1 jour ». */
  term: string;
  /** Définition en une phrase. */
  definition: string;
  /** Exemple chiffré. */
  example?: string;
  /** Leçon de l'Académie liée (CTX-03). */
  lessonHref?: string;
}

/** Bulle « C'est quoi ? » (ⓘ) : définition, exemple chiffré, lien vers la leçon (docs/02 §4). */
export function InfoBubble({ term, definition, example, lessonHref }: InfoBubbleProps) {
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label={`C'est quoi : ${term} ?`}
          className="-m-2 inline-flex size-10 items-center justify-center rounded-full text-text-muted hover:text-text"
        >
          <Info size={16} aria-hidden="true" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          sideOffset={4}
          collisionPadding={16}
          className="z-50 max-w-xs rounded-card border border-border bg-surface-2 p-4 text-sm text-text"
        >
          <p className="font-semibold">{term}</p>
          <p className="mt-1">{definition}</p>
          {example !== undefined && <p className="mt-2 text-text-muted">Exemple : {example}</p>}
          {lessonHref !== undefined && (
            <Link
              to={lessonHref}
              className="mt-3 inline-block font-medium text-accent-text underline"
            >
              Voir la leçon
            </Link>
          )}
          <Popover.Arrow className="fill-border" />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
