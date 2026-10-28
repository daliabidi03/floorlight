import { Info } from "lucide-react";
import { Popover } from "radix-ui";
import { Link } from "react-router";

import { type GlossaryCode, useGlossaryTerm } from "@/shared/lib/glossary";

export interface InfoBubbleProps {
  /** Terme du glossaire central expliqué par la bulle. */
  code: GlossaryCode;
  /** Nom affiché à côté de la bulle : repris dans le nom du bouton (« C'est quoi : PER ? »). */
  label: string;
  /** Précision propre à cet écran, ajoutée sous l'exemple (ex. « Ici : sur 14 bougies. »). */
  context?: string;
  /** Leçon de l'Académie liée (CTX-03). */
  lessonHref?: string;
}

function BubbleContent({ code, context, lessonHref }: Omit<InfoBubbleProps, "label">) {
  const { term, isLoading } = useGlossaryTerm(code);
  if (term === undefined) {
    return (
      <p role="status" className="text-text-muted">
        {isLoading
          ? "Chargement de la définition…"
          : "Définition momentanément indisponible : la plateforme ne répond pas. Réessayez dans un instant."}
      </p>
    );
  }
  return (
    <>
      <p className="font-semibold">{term.term}</p>
      <p className="mt-1">{term.definition}</p>
      <p className="mt-2 text-text-muted">Exemple : {term.example}</p>
      {context !== undefined && <p className="mt-2">{context}</p>}
      {lessonHref !== undefined && (
        <Link to={lessonHref} className="mt-3 inline-block font-medium text-accent-text underline">
          Voir la leçon
        </Link>
      )}
    </>
  );
}

/**
 * Bulle « C'est quoi ? » (ⓘ) : définition et exemple chiffré lus dans le glossaire central,
 * précision propre à l'écran, lien vers la leçon (docs/02 §4, EXT-08).
 */
export function InfoBubble({ code, label, context, lessonHref }: InfoBubbleProps) {
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label={`C'est quoi : ${label} ?`}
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
          <BubbleContent
            code={code}
            {...(context === undefined ? {} : { context })}
            {...(lessonHref === undefined ? {} : { lessonHref })}
          />
          <Popover.Arrow className="fill-border" />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
