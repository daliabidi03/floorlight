import type { ReactNode } from "react";
import { Link } from "react-router";

import { type ButtonSize, type ButtonVariant, buttonClassNames } from "./button-styles";

interface ButtonLinkProps {
  to: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
  className?: string;
  children: ReactNode;
}

/** Lien de navigation qui a l'apparence d'un bouton (ex. « Ouvrir le simulateur »). */
export function ButtonLink({
  to,
  variant = "primary",
  size = "md",
  icon,
  className,
  children,
}: ButtonLinkProps) {
  return (
    <Link to={to} className={buttonClassNames(variant, size, className)}>
      {icon}
      {children}
    </Link>
  );
}
