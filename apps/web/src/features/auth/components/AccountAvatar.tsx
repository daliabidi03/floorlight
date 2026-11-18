import { classNames } from "@/shared/lib/class-names";

import { initialsOf } from "../utils/initials";

interface AccountAvatarProps {
  name: string | null;
  /** La photo ou l'avatar de la galerie (EXT-102) ; absente : les initiales. */
  pictureUrl?: string | null;
  size?: number;
}

/**
 * L'avatar d'un compte (EXT-98, EXT-102) : sa photo, ou ses initiales dans un rond au filet d'un
 * pixel (EXT-132 : la forme des comptes dans les produits de référence). Décoratif : le bouton qui le porte dit le nom du compte. Les
 * initiales sont dessinées par CSS (`content`), pas écrites : le nom du bouton reste son seul texte
 * (règle axe « label-content-name-mismatch »).
 */
export function AccountAvatar({ name, pictureUrl = null, size = 36 }: AccountAvatarProps) {
  return (
    <span
      aria-hidden="true"
      data-initials={pictureUrl === null ? initialsOf(name) : undefined}
      style={{ width: size, height: size, fontSize: Math.max(11, Math.round(size * 0.38)) }}
      className={classNames(
        "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-surface-2 font-sans font-semibold text-text before:content-[attr(data-initials)]",
      )}
    >
      {pictureUrl !== null && (
        <img
          src={pictureUrl}
          alt=""
          width={size}
          height={size}
          className="size-full object-cover"
        />
      )}
    </span>
  );
}
