import { GraduationCap, Info } from "lucide-react";
import { Popover } from "radix-ui";
import { Link, useLocation } from "react-router";

import { lessonPath } from "@/shared/lib/academy-links";
import type { GlossaryTermResponse } from "@/shared/lib/api/generated/core-api";
import { type GlossaryCode, useGlossaryTerm } from "@/shared/lib/glossary";

export interface InfoBubbleProps {
  /** Terme du glossaire central expliqué par la bulle. */
  code: GlossaryCode;
  /** Nom affiché à côté de la bulle : repris dans le nom du bouton (« C'est quoi : PER ? »). */
  label: string;
  /** Précision propre à cet écran, ajoutée sous l'exemple (ex. « Ici : sur 14 bougies. »). */
  context?: string;
  /** Un bouton sans icône, posé sur le mot qu'il explique (TermLabel). */
  isOverText?: boolean;
}

/** Les quatre réponses d'une valeur calculée (EXT-73), dans cet ordre ; un mot du vocabulaire n'en a pas. */
const METHOD_LABELS = [
  ["method", "Comment on l'obtient"],
  ["data", "Sur quelles données"],
  ["source", "D'où elles viennent"],
  ["standard", "Selon quelle norme"],
] as const;

function MethodFacts({ term }: { term: GlossaryTermResponse }) {
  const facts = METHOD_LABELS.flatMap(([key, label]) => {
    const value = term[key];
    return value === null ? [] : [{ key, label, value }];
  });
  if (facts.length === 0) {
    return null;
  }
  return (
    <dl className="mt-2 flex flex-col gap-1.5 border-t border-border pt-2 text-xs">
      {facts.map(({ key, label, value }) => (
        <div key={key}>
          <dt className="font-medium text-text">{label}</dt>
          <dd className="text-text-muted">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function BubbleContent({ code, context }: Pick<InfoBubbleProps, "code" | "context">) {
  const { term, isLoading } = useGlossaryTerm(code);
  const { pathname } = useLocation();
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
      <MethodFacts term={term} />
      <p className="mt-2 text-text-muted">Exemple : {term.example}</p>
      {context !== undefined && <p className="mt-2">{context}</p>}
      {/* La leçon qui explique le terme (CTX-03), sauf si on la lit déjà */}
      {term.lessonSlug !== null && lessonPath(term.lessonSlug) !== pathname && (
        <Link
          to={lessonPath(term.lessonSlug)}
          className="mt-3 inline-flex items-center gap-1.5 font-medium text-accent-text underline"
        >
          <GraduationCap size={16} aria-hidden="true" />
          Apprendre dans l'Académie
        </Link>
      )}
    </>
  );
}

/**
 * Bulle « C'est quoi ? » (ⓘ) : définition et exemple chiffré lus dans le glossaire central,
 * précision propre à l'écran, lien vers la leçon de l'Académie qui l'explique (docs/02 §4, EXT-08,
 * CTX-03).
 */
export function InfoBubble({ code, label, context, isOverText = false }: InfoBubbleProps) {
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label={`C'est quoi : ${label} ?`}
          className={
            isOverText
              ? "absolute inset-x-0 top-1/2 h-6 min-w-6 -translate-y-1/2 cursor-help rounded-sm"
              : "-mx-1 -my-2 inline-flex size-8 items-center justify-center rounded-full text-text-muted hover:text-text"
          }
        >
          {!isOverText && <Info size={16} aria-hidden="true" />}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          sideOffset={4}
          collisionPadding={16}
          className="z-50 max-h-[min(36rem,var(--radix-popover-content-available-height))] max-w-[min(24rem,calc(100vw-2rem))] overflow-y-auto rounded-card border border-border bg-surface-2 p-4 text-sm text-text"
        >
          <BubbleContent code={code} {...(context === undefined ? {} : { context })} />
          <Popover.Arrow className="fill-border" />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
