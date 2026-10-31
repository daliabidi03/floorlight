import { classNames } from "@/shared/lib/class-names";

/**
 * Squelette de chargement : forme grise qui annonce le contenu à venir, à sa taille (aucun décalage
 * quand il arrive), balayée d'un reflet. Invisible pour les lecteurs d'écran (le conteneur parent
 * porte aria-busy) ; immobile si l'utilisateur réduit les animations. Jamais plus large que son
 * conteneur : une largeur fixe (w-64) ne déborde pas d'un petit écran. `isInline` : dans une
 * ligne de texte ou un bouton.
 */
export function Skeleton({
  className,
  isInline = false,
}: {
  className?: string;
  isInline?: boolean;
}) {
  const classes = classNames(
    "max-w-full animate-shimmer rounded-field bg-surface-2 motion-reduce:animate-none",
    className ?? "h-4 w-full",
  );
  // Dans un texte, un bouton ou un paragraphe, seul un élément en ligne est permis (HTML)
  return isInline ? (
    <span aria-hidden="true" className={classNames("inline-block align-middle", classes)} />
  ) : (
    <div aria-hidden="true" className={classes} />
  );
}
