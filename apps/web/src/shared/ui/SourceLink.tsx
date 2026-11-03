import { Link } from "react-router";

import { classNames } from "@/shared/lib/class-names";

interface SourceLinkProps {
  /** Le site d'origine (nouvel onglet), ou la méthode sur la page « Sources » (« /sources#… »). */
  href: string;
  /** Qui l'a publié ou calculé, lu par les lecteurs d'écran : « Banque mondiale ». */
  sourceName: string;
  className?: string;
}

const CLASSES =
  "inline-flex min-h-6 items-center text-xs text-text-muted underline decoration-dotted underline-offset-4 hover:text-text";

/**
 * Le petit lien « source » d'un chiffre ou d'une affirmation (ADR-029 D5) : un mot, jamais une
 * adresse. Vers le site d'origine dans un nouvel onglet, ou vers la méthode d'un calcul de
 * Floorlight ; son nom accessible nomme la source.
 */
export function SourceLink({ href, sourceName, className }: SourceLinkProps) {
  if (href.startsWith("/")) {
    return (
      <Link
        to={href}
        aria-label={`Source : ${sourceName}`}
        className={classNames(CLASSES, className)}
      >
        source
      </Link>
    );
  }
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Source : ${sourceName} (nouvel onglet)`}
      className={classNames(CLASSES, className)}
    >
      source
    </a>
  );
}
