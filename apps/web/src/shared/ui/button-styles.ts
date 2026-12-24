import { classNames } from "@/shared/lib/class-names";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md";

// Le libellé passe à la ligne s'il manque de place : un bouton long ne doit jamais élargir la page
// sur un petit écran (NFR-03).
// Pression : le bouton s'enfonce légèrement (98 %), en 120 ms ; immobile avec moins d'animations.
// Rayon de 4 px dans l'application (Command Center, EXT-243, A.1) ; aucun arrondi dans la partie
// publique (EXT-88 : --radius-field y vaut 0). Le bouton principal est ivoire dans l'application, à l'encre dans le public.
// Désactivé : un contour pointillé (outline : il ne prend aucune place, la taille ne change pas) et
// un texte atténué, sans fond plein ni survol (EXT-241, partie D). L'ancien style, le bouton actif à 50 % d'opacité, se lisait « actif assombri ».
const INERT =
  "disabled:cursor-not-allowed disabled:active:scale-100 disabled:border-transparent disabled:text-text-muted disabled:shadow-none " +
  "disabled:outline disabled:outline-1 disabled:outline-dashed disabled:outline-border disabled:-outline-offset-1 " +
  "aria-disabled:cursor-not-allowed aria-disabled:active:scale-100 aria-disabled:border-transparent aria-disabled:text-text-muted aria-disabled:shadow-none " +
  "aria-disabled:outline aria-disabled:outline-1 aria-disabled:outline-dashed aria-disabled:outline-border aria-disabled:-outline-offset-1";

const BASE =
  "inline-flex items-center justify-center gap-2 rounded-field text-center font-medium " +
  "transition-[filter,background-color,border-color,transform,box-shadow] duration-fast ease-standard " +
  "active:scale-[0.98] motion-reduce:active:scale-100 " +
  INERT;

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    // Au survol, le bouton fonce : un fond rendu transparent passerait sous 4,5:1 (WCAG 1.4.3)
    "bg-button-primary text-button-primary-text hover:brightness-90 " +
    "disabled:bg-surface-2 disabled:hover:brightness-100 aria-disabled:bg-surface-2 aria-disabled:hover:brightness-100",
  secondary:
    "border border-border bg-surface-2 text-text hover:border-text-muted " +
    "disabled:bg-transparent disabled:hover:border-border aria-disabled:bg-transparent aria-disabled:hover:border-border",
  ghost:
    "bg-transparent text-text hover:bg-surface-2 " +
    "disabled:hover:bg-transparent aria-disabled:hover:bg-transparent",
  danger:
    "border border-loss bg-transparent text-loss-text hover:bg-surface-2 " +
    "disabled:hover:bg-transparent aria-disabled:hover:bg-transparent",
};

// Hauteurs en jetons (EXT-242, ADR-109 D16) : 40 et 44 px dans la partie publique (docs/02 §8),
// 32 et 36 px dans l'application, des cibles de 24 px au moins (WCAG 2.5.8)
const SIZES: Record<ButtonSize, string> = {
  sm: "min-h-(--control-sm) min-w-(--control-sm) px-3 text-sm",
  md: "min-h-(--control-md) min-w-(--control-md) px-4 text-base",
};

/** Classes d'un bouton : partagées par <Button> et <ButtonLink> pour un rendu identique. */
export function buttonClassNames(
  variant: ButtonVariant = "primary",
  size: ButtonSize = "md",
  className?: string,
): string {
  return classNames(BASE, VARIANTS[variant], SIZES[size], className);
}
