import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { Collapsible } from "radix-ui";
import { type ReactNode, useState } from "react";

import { buttonClassNames } from "./button-styles";

interface FilterPanelProps {
  /** Nombre de filtres avancés choisis, rappelé sur le bouton quand le panneau est fermé. */
  activeCount: number;
  children: ReactNode;
  /**
   * La barre d'outils de la liste (recherche, vues, export) : le bouton des filtres se range à sa
   * droite, sur la même ligne (EXT-243, partie C), au lieu d'une ligne à lui.
   */
  toolbar?: ReactNode;
}

/**
 * Filtres avancés repliables (refonte 2, ADR-022 D11) : fermés, ils ne prennent qu'un bouton qui
 * dit combien sont choisis ; les pastilles des filtres actifs restent visibles sous la barre.
 */
export function FilterPanel({ activeCount, children, toolbar }: FilterPanelProps) {
  const [isOpen, setOpen] = useState(false);
  const trigger = (
    <Collapsible.Trigger className={buttonClassNames("secondary", "sm", "self-start lg:self-end")}>
      <SlidersHorizontal size={16} aria-hidden="true" />
      Filtres avancés{activeCount > 0 ? ` (${String(activeCount)})` : ""}
      <ChevronDown
        size={16}
        aria-hidden="true"
        className={isOpen ? "rotate-180 transition-transform" : "transition-transform"}
      />
    </Collapsible.Trigger>
  );
  return (
    <Collapsible.Root open={isOpen} onOpenChange={setOpen} className="flex flex-col gap-3">
      {toolbar === undefined ? (
        trigger
      ) : (
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
          <div className="min-w-0 lg:flex-1">{toolbar}</div>
          {trigger}
        </div>
      )}
      <Collapsible.Content className="grid grid-cols-1 gap-3 rounded-card surface-glass border p-4 sm:grid-cols-2 lg:grid-cols-4">
        {children}
      </Collapsible.Content>
    </Collapsible.Root>
  );
}
