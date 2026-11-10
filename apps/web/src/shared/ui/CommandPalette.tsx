import { Search } from "lucide-react";
import { Dialog } from "radix-ui";
import { type KeyboardEvent, type ReactNode, useId, useState } from "react";

import { classNames } from "@/shared/lib/class-names";

export interface CommandPaletteItem {
  id: string;
  title: string;
  subtitle?: string;
  /** Petite image devant le titre (logo d'un instrument, EXT-65). */
  visual?: ReactNode;
}

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Titre de la fenêtre, lu par les lecteurs d'écran. */
  title: string;
  placeholder: string;
  query: string;
  onQueryChange: (query: string) => void;
  items: CommandPaletteItem[];
  onSelect: (item: CommandPaletteItem) => void;
  /** Message quand aucun élément ne correspond. */
  emptyMessage: string;
  /** Filtres sous le champ (classe, place, devise…), et ce qu'ils retiennent. */
  toolbar?: ReactNode;
}

/**
 * Palette de commandes (docs/02 §7) : un champ, une liste, tout au clavier.
 * Flèches haut et bas pour choisir, Entrée pour ouvrir, Échap pour fermer (motif « combobox »
 * de l'ARIA Authoring Practices : le focus reste dans le champ).
 */
export function CommandPalette({
  open,
  onOpenChange,
  title,
  placeholder,
  query,
  onQueryChange,
  items,
  onSelect,
  emptyMessage,
  toolbar,
}: CommandPaletteProps) {
  const listId = useId();
  const [requestedIndex, setActiveIndex] = useState(0);
  const activeIndex = Math.min(requestedIndex, Math.max(0, items.length - 1));
  const activeItem = items[activeIndex];

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((activeIndex + 1) % Math.max(1, items.length));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((activeIndex - 1 + items.length) % Math.max(1, items.length));
    } else if (event.key === "Enter" && activeItem !== undefined) {
      event.preventDefault();
      onSelect(activeItem);
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/60" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed top-[15vh] left-1/2 z-50 w-[min(36rem,calc(100vw-2rem))] -translate-x-1/2 overflow-hidden rounded-dialog border border-border bg-surface-1 text-text"
        >
          <Dialog.Title className="sr-only">{title}</Dialog.Title>
          <div className="flex items-center gap-3 border-b border-border px-4">
            <Search size={18} aria-hidden="true" className="shrink-0 text-text-muted" />
            <input
              role="combobox"
              aria-label={title}
              aria-expanded={items.length > 0}
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={
                activeItem === undefined ? undefined : `${listId}-${activeItem.id}`
              }
              value={query}
              onChange={(event) => {
                setActiveIndex(0);
                onQueryChange(event.target.value);
              }}
              onKeyDown={handleKeyDown}
              placeholder={placeholder}
              className="min-h-14 w-full min-w-0 bg-transparent text-base outline-none placeholder:text-text-muted"
            />
          </div>
          {toolbar !== undefined && (
            <div className="border-b border-border px-4 py-3">{toolbar}</div>
          )}
          <ul
            id={listId}
            role="listbox"
            aria-label={title}
            className="max-h-80 overflow-y-auto p-2"
          >
            {items.map((item, index) => (
              <li
                key={item.id}
                id={`${listId}-${item.id}`}
                role="option"
                aria-selected={index === activeIndex}
                onPointerMove={() => {
                  setActiveIndex(index);
                }}
                onClick={() => {
                  onSelect(item);
                }}
                className={classNames(
                  "flex cursor-pointer items-center gap-3 rounded-field px-3 py-2",
                  index === activeIndex && "bg-surface-2",
                )}
              >
                {item.visual}
                <span className="flex min-w-0 flex-col">
                  <span className="text-text">{item.title}</span>
                  {item.subtitle !== undefined && (
                    <span className="text-xs text-text-muted">{item.subtitle}</span>
                  )}
                </span>
              </li>
            ))}
          </ul>
          {items.length === 0 && (
            <p role="status" className="px-6 pb-6 text-sm text-text-muted">
              {emptyMessage}
            </p>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
