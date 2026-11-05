import { classNames } from "@/shared/lib/class-names";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md";

// Le libellé passe à la ligne s'il manque de place : un bouton long ne doit jamais élargir la page
// sur un petit écran (NFR-03).
// Pression : le bouton s'enfonce légèrement (98 %), en 120 ms ; immobile avec moins d'animations.
// Survol du bouton principal : une lueur ambrée, la lumière de Floorlight (docs/02 §4), sans ombre.
const BASE =
  "inline-flex items-center justify-center gap-2 rounded-field text-center font-medium " +
  "transition-[filter,background-color,border-color,transform,box-shadow] duration-fast ease-standard " +
  "active:scale-[0.98] motion-reduce:active:scale-100 " +
  "disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100 aria-disabled:cursor-not-allowed aria-disabled:opacity-50 aria-disabled:active:scale-100";

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "bg-accent text-accent-contrast hover:brightness-110 " +
    "hover:shadow-[0_0_24px_-6px_var(--accent)] disabled:shadow-none aria-disabled:shadow-none",
  secondary: "border border-border bg-surface-2 text-text hover:border-text-muted",
  ghost: "bg-transparent text-text hover:bg-surface-2",
  danger: "border border-loss bg-transparent text-loss-text hover:bg-surface-2",
};

// Zones cliquables d'au moins 40 × 40 px (docs/02 §8)
const SIZES: Record<ButtonSize, string> = {
  sm: "min-h-10 min-w-10 px-3 text-sm",
  md: "min-h-11 min-w-11 px-4 text-base",
};

/** Classes d'un bouton : partagées par <Button> et <ButtonLink> pour un rendu identique. */
export function buttonClassNames(
  variant: ButtonVariant = "primary",
  size: ButtonSize = "md",
  className?: string,
): string {
  return classNames(BASE, VARIANTS[variant], SIZES[size], className);
}
