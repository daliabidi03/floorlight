import { classNames } from "@/shared/lib/class-names";

/**
 * Squelette de chargement : forme grise qui annonce le contenu à venir, à sa taille (aucun décalage
 * quand il arrive), balayée d'un reflet. Invisible pour les lecteurs d'écran (le conteneur parent
 * porte aria-busy) ; immobile si l'utilisateur réduit les animations. Jamais plus large que son
 * conteneur : une largeur fixe (w-64) ne déborde pas d'un petit écran.
 */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={classNames(
        "max-w-full animate-shimmer rounded-field bg-surface-2 motion-reduce:animate-none",
        className ?? "h-4 w-full",
      )}
    />
  );
}
