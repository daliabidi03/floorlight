import { Info } from "lucide-react";
import { Popover } from "radix-ui";

/** La phrase d'une carte, derrière une bulle : au tableau de bord, le titre pose déjà la question. */
export function CardHint({ title, text }: { title: string; text: string }) {
  return (
    <Popover.Root>
      <Popover.Trigger
        aria-label={`C'est quoi : ${title}`}
        className="ml-1 inline-flex size-6 items-center justify-center rounded-full align-middle text-text-muted hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <Info size={14} aria-hidden="true" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side="top"
          align="start"
          sideOffset={6}
          collisionPadding={16}
          className="z-50 max-h-[min(32rem,var(--radix-popover-content-available-height))] overflow-y-auto max-w-xs rounded-card border border-border bg-surface-1 p-3 text-sm text-text shadow-lg"
        >
          {text}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
