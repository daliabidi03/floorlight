import { Tabs as RadixTabs } from "radix-ui";
import { type ReactNode, useEffect, useRef } from "react";

import { classNames } from "@/shared/lib/class-names";

import type { TabItem } from "./Tabs";

interface StickyTabsProps {
  /** Nom de l'ensemble d'onglets pour les lecteurs d'écran. */
  label: string;
  items: TabItem[];
  value: string;
  onValueChange: (value: string) => void;
  /** Distance au haut de l'écran : elle dépend de l'en-tête du cadre. */
  stickyTopClassName: string;
  /** Ce qui reste à portée de vue à droite de la barre, comme le dernier cours. */
  aside?: ReactNode;
}

/**
 * Une barre d'onglets qui reste en haut de l'écran (EXT-23). Seul l'onglet ouvert est monté : son
 * contenu ne se charge qu'au clic. Flèches au clavier grâce à Radix ; sur un écran étroit, la
 * rangée défile, et l'onglet ouvert est ramené à l'écran.
 */
export function StickyTabs({
  label,
  items,
  value,
  onValueChange,
  stickyTopClassName,
  aside,
}: StickyTabsProps) {
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const active = list.current?.querySelector('[data-state="active"]');
    active?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [value]);
  return (
    <RadixTabs.Root value={value} onValueChange={onValueChange} className="flex min-w-0 flex-col">
      <div
        className={classNames(
          "glass-bar sticky z-20 flex min-w-0 items-center justify-between gap-4 rounded-card border border-border p-1",
          stickyTopClassName,
        )}
      >
        <RadixTabs.List
          ref={list}
          aria-label={label}
          className="flex min-w-0 gap-1 overflow-x-auto [scrollbar-width:none]"
        >
          {items.map((item) => (
            <RadixTabs.Trigger
              key={item.value}
              value={item.value}
              className="min-h-10 shrink-0 rounded-field px-3 text-sm whitespace-nowrap text-text-muted transition-colors duration-[var(--duration-fast)] hover:text-text focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent data-[state=active]:bg-surface-2 data-[state=active]:font-medium data-[state=active]:text-text motion-reduce:transition-none"
            >
              {item.label}
            </RadixTabs.Trigger>
          ))}
        </RadixTabs.List>
        {aside !== undefined && <div className="hidden shrink-0 pr-3 2xl:block">{aside}</div>}
      </div>
      {items.map((item) => (
        <RadixTabs.Content
          key={item.value}
          value={item.value}
          className="mt-6 rounded-card focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
        >
          {item.content}
        </RadixTabs.Content>
      ))}
    </RadixTabs.Root>
  );
}
