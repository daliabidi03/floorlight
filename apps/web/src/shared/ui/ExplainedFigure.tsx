import type { ReactNode } from "react";
import { Popover } from "radix-ui";

import type { Provenance } from "@/shared/lib/provenance";

import { SourceCard } from "./SourceCard";

/** La fin du nom de chaque chiffre expliqué : « 956 Actions : d'où vient ce chiffre ? ». */
export const EXPLAINED_FIGURE_QUESTION = "d'où vient ce chiffre ?";

interface ExplainedFigureProps {
  provenance: Provenance;
  /** Le chiffre et ce qu'il compte, au début du nom du bouton : « 956 actions ». */
  label: string;
  /** Le chiffre tel qu'il s'affiche : c'est lui qu'on clique. */
  children: ReactNode;
}

/**
 * Un chiffre qui s'explique lui-même (EXT-20, EXT-92) : on clique ou on touche le chiffre, sa fiche
 * de source s'ouvre, jamais au survol. Un soulignement pointillé discret et le curseur main le
 * signalent ; il n'y a plus de bouton « ? » à côté. C'est un vrai bouton : Radix gère le clavier
 * (Entrée, Espace), Échap, le clic à l'extérieur et le retour du focus. Le nom du bouton commence
 * par le texte visible, pour qu'une commande vocale le trouve (WCAG 2.5.3).
 */
export function ExplainedFigure({ provenance, label, children }: ExplainedFigureProps) {
  return (
    <Popover.Root>
      <Popover.Trigger
        aria-label={`${label} : ${EXPLAINED_FIGURE_QUESTION}`}
        className="inline-flex min-h-(--control-md) cursor-pointer items-center rounded-sm text-inherit underline decoration-current/45 decoration-dotted decoration-1 underline-offset-[0.2em] hover:decoration-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent data-[state=open]:decoration-solid"
      >
        {children}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side="top"
          align="center"
          sideOffset={4}
          collisionPadding={16}
          className="z-50 max-h-[min(24rem,var(--radix-popover-content-available-height))] w-[min(20rem,calc(100vw-2rem))] overflow-y-auto rounded-card border border-border bg-surface-1 p-4 text-sm text-text shadow-[0_18px_48px_var(--pane-shadow)]"
        >
          <SourceCard provenance={provenance} />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
