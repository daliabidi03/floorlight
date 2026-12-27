import { Info } from "lucide-react";
import { Popover } from "radix-ui";
import type { ReactNode } from "react";

/**
 * Ce qu'une page a de plus à dire, derrière un ⓘ à côté de son titre (EXT-87) : le premier écran
 * garde une seule ligne ; le complément s'ouvre au clic ou au clavier, jamais au survol seul.
 */
export function PageDetails({ topic, children }: { topic: string; children: ReactNode }) {
  return (
    <Popover.Root>
      <Popover.Trigger
        aria-label={`En savoir plus : ${topic}`}
        className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-text-muted hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <Info size={18} aria-hidden="true" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side="bottom"
          align="start"
          sideOffset={8}
          collisionPadding={16}
          className="z-50 max-h-[min(32rem,var(--radix-popover-content-available-height))] overflow-y-auto max-w-[min(24rem,calc(100vw-2rem))] rounded-card border border-border bg-surface-1 p-4 text-sm leading-relaxed text-text"
        >
          {children}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
