import { Tooltip } from "radix-ui";
import { NavLink } from "react-router";

import { revealProps } from "@/features/home/utils/reveal";

import { NAV_LINK_CLASSES } from "./nav-link-classes";

export interface PublicNavItem {
  to: string;
  label: string;
  /** Ce que la page apporte, en une phrase : au survol et au focus, et sous le libellé sur téléphone. */
  description: string;
}

/**
 * Un lien de la navigation publique (ADR-029 D1) : sa description s'ouvre au survol et au focus
 * clavier, et les lecteurs d'écran la lisent avec le lien (Radix la relie par `aria-describedby`).
 */
export function PublicNavLink({ item, index }: { item: PublicNavItem; index: number }) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>
        {/* Sur l'accueil, chaque lien apparaît à son tour (ADR-063 D2) ; ailleurs, l'attribut est inerte */}
        <NavLink to={item.to} className={NAV_LINK_CLASSES} {...revealProps(index)}>
          {item.label}
        </NavLink>
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
          side="bottom"
          sideOffset={6}
          className="z-50 max-w-60 rounded-field border border-border bg-surface-2 px-3 py-2 text-sm text-text"
        >
          {item.description}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
