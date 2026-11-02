import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { Collapsible } from "radix-ui";
import { type ReactNode, useState } from "react";

import { buttonClassNames } from "./button-styles";

interface FilterPanelProps {
  /** Nombre de filtres avancés choisis, rappelé sur le bouton quand le panneau est fermé. */
  activeCount: number;
  children: ReactNode;
}

/**
 * Filtres avancés repliables (refonte 2, ADR-022 D11) : fermés, ils ne prennent qu'un bouton qui
 * dit combien sont choisis ; les pastilles des filtres actifs restent visibles sous la barre.
 */
export function FilterPanel({ activeCount, children }: FilterPanelProps) {
  const [isOpen, setOpen] = useState(false);
  return (
    <Collapsible.Root open={isOpen} onOpenChange={setOpen} className="flex flex-col gap-3">
      <Collapsible.Trigger className={buttonClassNames("secondary", "sm", "self-start")}>
        <SlidersHorizontal size={16} aria-hidden="true" />
        Filtres avancés{activeCount > 0 ? ` (${String(activeCount)})` : ""}
        <ChevronDown
          size={16}
          aria-hidden="true"
          className={isOpen ? "rotate-180 transition-transform" : "transition-transform"}
        />
      </Collapsible.Trigger>
      <Collapsible.Content className="grid grid-cols-1 gap-3 rounded-card border border-border bg-surface-1 p-4 sm:grid-cols-2 lg:grid-cols-4">
        {children}
      </Collapsible.Content>
    </Collapsible.Root>
  );
}
