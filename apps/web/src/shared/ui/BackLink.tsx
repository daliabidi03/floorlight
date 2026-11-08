import { ArrowLeft } from "lucide-react";
import { Link } from "react-router";

/**
 * Le lien de retour de tous les écrans (lot 9, ADR-049 D2) : en haut à gauche, au-dessus du titre,
 * discret ; il dit où il ramène.
 */
export function BackLink({ to, label }: { to: string; label: string }) {
  return (
    <Link
      to={to}
      className="inline-flex w-fit items-center gap-1 text-sm text-text-muted hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      <ArrowLeft size={16} aria-hidden="true" />
      {label}
    </Link>
  );
}
