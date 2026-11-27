import { Tabs as RadixTabs } from "radix-ui";
import { type ReactNode, useEffect, useRef } from "react";

import { classNames } from "@/shared/lib/class-names";
import { type HiddenSide, hiddenSideOf, useScrollEdges } from "@/shared/lib/use-scroll-edges";

/**
 * Le bord derrière lequel des onglets restent cachés s'efface en fondu : une ombre intérieure ne se
 * voyait pas sur le fond sombre, et l'onglet suivant semblait manquer (EXT-241, partie D).
 */
const EDGE_FADES: Record<HiddenSide, string> = {
  gauche: "[mask-image:linear-gradient(to_right,transparent,black_3rem)]",
  droite: "[mask-image:linear-gradient(to_left,transparent,black_3rem)]",
  deux: "[mask-image:linear-gradient(to_right,transparent,black_3rem,black_calc(100%-3rem),transparent)]",
};

export interface TabItem<T extends string = string> {
  value: T;
  label: string;
  content: ReactNode;
}

interface TabsProps<T extends string> {
  /** Nom de l'ensemble d'onglets pour les lecteurs d'écran. */
  label: string;
  items: TabItem<T>[];
  defaultValue?: T;
  /** Onglet ouvert, quand l'écran le garde lui-même (dans l'adresse, par exemple). */
  value?: T;
  onValueChange?: (value: T) => void;
  /**
   * Barre collée en haut de l'écran pendant le défilement (fiche d'un instrument, EXT-23) : sa
   * distance au haut, qui dépend de l'en-tête du cadre.
   */
  stickyTopClassName?: string;
  /** Ce qui reste à portée de vue à droite d'une barre collée, comme le dernier cours. */
  aside?: ReactNode;
  /**
   * L'aparté sur sa propre rangée, au-dessus des onglets, à toutes les largeurs (fiche d'un
   * instrument, EXT-230) : il porte l'identité et les actions, toujours à portée, téléphone compris.
   */
  isAsideAlwaysShown?: boolean;
  /**
   * Des onglets métier, en tête d'un espace de travail (Structuration, ADR-104) : même barre
   * soulignée (ADR-049 D1), en plus grand (16 px, 48 px de haut, soulignement de 3 px).
   */
  isLarge?: boolean;
}

/** Ce qui ne change pas d'une taille à l'autre : couleurs, soulignement, focus. */
const TRIGGER =
  "-mb-px shrink-0 border-transparent whitespace-nowrap text-text-muted transition-colors duration-[var(--duration-fast)] hover:text-text focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent data-[state=active]:border-accent data-[state=active]:font-medium data-[state=active]:text-text motion-reduce:transition-none";
const TRIGGER_SIZES = {
  default: "min-h-(--control-sm) border-b-2 px-4 text-sm",
  /** La variante agrandie (`isLarge`) : seules la taille, la hauteur et l'épaisseur changent. */
  large: "min-h-12 border-b-[3px] px-5 text-base",
};

/**
 * Les onglets de toute l'application (lot 9, ADR-049 D1) : un seul composant, un seul style, une
 * barre soulignée. Flèches au clavier grâce à Radix ; seul l'onglet ouvert est monté. Sur un écran
 * étroit, la rangée défile dans sa propre zone, une ombre au bord dit qu'il reste des onglets, et
 * l'onglet ouvert est ramené à l'écran. Une barre peut rester collée en haut de l'écran.
 */
export function Tabs<T extends string = string>({
  label,
  items,
  defaultValue,
  value,
  onValueChange,
  stickyTopClassName,
  aside,
  isAsideAlwaysShown = false,
  isLarge = false,
}: TabsProps<T>) {
  const list = useRef<HTMLDivElement>(null);
  const hiddenSide = hiddenSideOf(useScrollEdges(list, items.length));
  const isSticky = stickyTopClassName !== undefined;
  useEffect(() => {
    const row = list.current;
    const active = row?.querySelector<HTMLElement>('[data-state="active"]');
    if (row === null || active === null || active === undefined) {
      return;
    }
    // La rangée seule défile, à l'horizontale : jamais la page (une barre d'onglets sous la ligne
    // de flottaison faisait descendre l'accueil au chargement, parcours réel du 08/11/2026)
    const left = active.offsetLeft;
    const right = left + active.offsetWidth;
    if (left < row.scrollLeft) {
      row.scrollLeft = left;
    } else if (right > row.scrollLeft + row.clientWidth) {
      row.scrollLeft = right - row.clientWidth;
    }
  }, [value]);
  const tabList = (
    <RadixTabs.List
      ref={list}
      aria-label={label}
      data-hidden-tabs={hiddenSide}
      className={classNames(
        "relative flex min-w-0 gap-1 overflow-x-auto [scrollbar-width:none]",
        !isSticky && "border-b border-border",
        hiddenSide !== undefined && EDGE_FADES[hiddenSide],
      )}
    >
      {items.map((item) => (
        <RadixTabs.Trigger
          key={item.value}
          value={item.value}
          className={classNames(TRIGGER, TRIGGER_SIZES[isLarge ? "large" : "default"])}
        >
          {item.label}
        </RadixTabs.Trigger>
      ))}
    </RadixTabs.List>
  );
  return (
    <RadixTabs.Root
      defaultValue={defaultValue ?? items[0]?.value}
      {...(value === undefined ? {} : { value })}
      {...(onValueChange === undefined
        ? {}
        : {
            onValueChange: (next: string) => {
              onValueChange(next as T);
            },
          })}
      className="flex min-w-0 flex-col"
    >
      {isSticky && isAsideAlwaysShown ? (
        <div
          className={classNames(
            "glass-bar sticky z-20 flex min-w-0 flex-col gap-1 rounded-card border border-border px-2 pt-2",
            stickyTopClassName,
          )}
        >
          {aside !== undefined && <div className="min-w-0 px-2">{aside}</div>}
          {tabList}
        </div>
      ) : isSticky ? (
        <div
          className={classNames(
            "glass-bar sticky z-20 flex min-w-0 items-end justify-between gap-4 rounded-card border border-border px-2 pt-1",
            stickyTopClassName,
          )}
        >
          {tabList}
          {aside !== undefined && (
            <div className="hidden shrink-0 self-center pr-1 2xl:block">{aside}</div>
          )}
        </div>
      ) : (
        tabList
      )}
      {items.map((item) => (
        <RadixTabs.Content
          key={item.value}
          value={item.value}
          className={classNames(
            "rounded-card focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent",
            isSticky ? "mt-6" : "pt-4",
          )}
        >
          {item.content}
        </RadixTabs.Content>
      ))}
    </RadixTabs.Root>
  );
}
