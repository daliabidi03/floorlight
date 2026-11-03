import { Tooltip } from "radix-ui";
import { NavLink } from "react-router";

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
export function PublicNavLink({ item }: { item: PublicNavItem }) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>
        <NavLink to={item.to} className={NAV_LINK_CLASSES}>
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
