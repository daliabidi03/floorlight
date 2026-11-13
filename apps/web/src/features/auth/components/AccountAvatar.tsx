import { classNames } from "@/shared/lib/class-names";

import { initialsOf } from "../utils/initials";

/**
 * L'avatar d'un compte (EXT-98) : ses initiales dans un carré au filet d'un pixel, dans le registre
 * de l'espace. Décoratif : le bouton qui le porte dit le nom du compte.
 */
export function AccountAvatar({ name, size = 36 }: { name: string | null; size?: number }) {
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size }}
      className={classNames(
        "inline-flex shrink-0 items-center justify-center border border-border bg-surface-1 font-display text-sm text-text",
      )}
    >
      {initialsOf(name)}
    </span>
  );
}
