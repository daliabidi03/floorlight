import { Popover } from "radix-ui";

import type { Provenance } from "@/shared/lib/provenance";

import { SourceCard } from "./SourceCard";

interface FigureQuestionProps {
  provenance: Provenance;
  /** Le chiffre et ce qu'il compte, repris dans le nom du bouton : « 956 actions ». */
  label: string;
}

/**
 * Le bouton « ? » à côté d'un chiffre (EXT-20) : la fiche de source s'ouvre au clic ou au toucher,
 * jamais au survol. Radix gère le clavier (Entrée, Espace), Échap, le clic à l'extérieur et le
 * retour du focus sur le bouton.
 */
export function FigureQuestion({ provenance, label }: FigureQuestionProps) {
  return (
    <Popover.Root>
      <Popover.Trigger
        aria-label={`D'où vient ce chiffre : ${label} ?`}
        className="group inline-flex size-11 shrink-0 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <span
          aria-hidden="true"
          className="inline-flex size-6 items-center justify-center rounded-full border border-border text-sm text-text-muted group-hover:border-accent group-hover:text-text group-data-[state=open]:border-accent group-data-[state=open]:text-text"
        >
          ?
        </span>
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
