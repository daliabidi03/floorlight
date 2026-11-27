import { ChevronDown } from "lucide-react";
import { Collapsible } from "radix-ui";
import type { ReactNode } from "react";

/** Un détail replié (sources, méthode, légende) : disponible, sans charger l'écran. */
export function MoreDetails({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Collapsible.Root>
      <Collapsible.Trigger className="group inline-flex min-h-(--control-sm) items-center gap-1 rounded-field text-sm text-text-muted hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
        {label}
        <ChevronDown
          size={16}
          aria-hidden="true"
          className="transition-transform duration-[var(--duration-fast)] group-data-[state=open]:rotate-180 motion-reduce:transition-none"
        />
      </Collapsible.Trigger>
      <Collapsible.Content className="flex flex-col gap-2 pt-1">{children}</Collapsible.Content>
    </Collapsible.Root>
  );
}
