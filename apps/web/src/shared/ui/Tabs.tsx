import { Tabs as RadixTabs } from "radix-ui";
import type { ReactNode } from "react";

export interface TabItem {
  value: string;
  label: string;
  content: ReactNode;
}

interface TabsProps {
  /** Nom de l'ensemble d'onglets pour les lecteurs d'écran. */
  label: string;
  items: TabItem[];
  defaultValue?: string;
  /** Onglet ouvert, quand l'écran le garde lui-même (dans l'adresse, par exemple). */
  value?: string;
  onValueChange?: (value: string) => void;
}

/**
 * Onglets accessibles au clavier (flèches gauche / droite) grâce à Radix. Sur un écran étroit, la
 * rangée d'onglets défile horizontalement dans sa propre zone : la page ne s'élargit jamais.
 */
export function Tabs({ label, items, defaultValue, value, onValueChange }: TabsProps) {
  return (
    <RadixTabs.Root
      defaultValue={defaultValue ?? items[0]?.value}
      {...(value === undefined ? {} : { value })}
      {...(onValueChange === undefined ? {} : { onValueChange })}
      className="min-w-0"
    >
      <RadixTabs.List
        aria-label={label}
        className="flex gap-1 overflow-x-auto border-b border-border"
      >
        {items.map((item) => (
          <RadixTabs.Trigger
            key={item.value}
            value={item.value}
            className="-mb-px min-h-10 shrink-0 border-b-2 border-transparent px-4 text-sm whitespace-nowrap text-text-muted hover:text-text data-[state=active]:border-accent data-[state=active]:text-text"
          >
            {item.label}
          </RadixTabs.Trigger>
        ))}
      </RadixTabs.List>
      {items.map((item) => (
        <RadixTabs.Content key={item.value} value={item.value} className="pt-4">
          {item.content}
        </RadixTabs.Content>
      ))}
    </RadixTabs.Root>
  );
}
