import type { ButtonHTMLAttributes, ReactNode } from "react";

import { type ButtonSize, type ButtonVariant, buttonClassNames } from "./button-styles";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Icône Lucide placée avant le texte (décorative : le texte suffit à comprendre). */
  icon?: ReactNode;
}

/** Bouton : le texte est toujours un verbe d'action (« Passer l'ordre », docs/02 §9). */
export function Button({
  variant = "primary",
  size = "md",
  icon,
  className,
  type = "button",
  children,
  ...rest
}: ButtonProps) {
  return (
    <button type={type} className={buttonClassNames(variant, size, className)} {...rest}>
      {icon}
      {children}
    </button>
  );
}
