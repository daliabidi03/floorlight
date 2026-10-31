import { Tabs as RadixTabs } from "radix-ui";
import type { ReactNode } from "react";

export interface PillTab<T extends string> {
  value: T;
  label: string;
  content: ReactNode;
}

interface PillTabsProps<T extends string> {
  /** Nom de l'ensemble d'onglets pour les lecteurs d'écran. */
  label: string;
  value: T;
  onChange: (value: T) => void;
  items: PillTab<T>[];
}

/**
 * Onglets en pilule (refonte 2) : pour changer de marché d'un clic. Radix les rend accessibles au
 * clavier (flèches) ; sur un écran étroit, la rangée défile dans sa propre zone. Seul l'onglet
 * choisi est rendu : ses requêtes ne partent qu'à son ouverture.
 */
export function PillTabs<T extends string>({ label, value, onChange, items }: PillTabsProps<T>) {
  return (
    <RadixTabs.Root
      value={value}
      onValueChange={(next) => {
        const found = items.find((item) => item.value === next);
        if (found !== undefined) {
          onChange(found.value);
        }
      }}
      className="min-w-0"
    >
      <RadixTabs.List
        aria-label={label}
        className="inline-flex max-w-full gap-1 overflow-x-auto rounded-full border border-border bg-surface-1 p-1"
      >
        {items.map((item) => (
          <RadixTabs.Trigger
            key={item.value}
            value={item.value}
            className="min-h-10 shrink-0 rounded-full px-4 text-sm whitespace-nowrap text-text-muted transition-colors duration-[var(--duration-fast)] hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent data-[state=active]:bg-text data-[state=active]:text-bg motion-reduce:transition-none"
          >
            {item.label}
          </RadixTabs.Trigger>
        ))}
      </RadixTabs.List>
      {items.map((item) => (
        <RadixTabs.Content key={item.value} value={item.value} className="pt-6 outline-none">
          {item.value === value ? item.content : null}
        </RadixTabs.Content>
      ))}
    </RadixTabs.Root>
  );
}
