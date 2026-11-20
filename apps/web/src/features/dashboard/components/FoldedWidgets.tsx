import { ChevronDown } from "lucide-react";
import { Collapsible } from "radix-ui";
import { type ReactNode, useState } from "react";

/**
 * « Mes widgets », replié (EXT-201) : les widgets de marché d'un rôle sans portefeuille restent à
 * portée d'un clic, sans peser sur le tableau de bord. Rien n'est lu tant que c'est replié : la page
 * garde son budget de requêtes (ADR-094) et ses widgets restent personnalisables.
 */
export function FoldedWidgets({
  label = "Mes widgets",
  children,
}: {
  label?: string;
  children: ReactNode;
}) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <Collapsible.Root open={isOpen} onOpenChange={setIsOpen} className="flex flex-col gap-4">
      <Collapsible.Trigger className="inline-flex w-fit items-center gap-2 rounded-field border border-border px-3 py-2 text-sm text-text-muted hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
        {label}
        <ChevronDown
          size={16}
          aria-hidden="true"
          className={isOpen ? "rotate-180 transition-transform" : "transition-transform"}
        />
      </Collapsible.Trigger>
      <Collapsible.Content>{children}</Collapsible.Content>
    </Collapsible.Root>
  );
}
