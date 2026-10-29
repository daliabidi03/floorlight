import { type ReactNode, ViewTransition } from "react";
import { useLocation } from "react-router";

/**
 * Transition de page (docs/02 §8 bis) : React Router change de page dans une transition React, et
 * React la confie au navigateur (View Transitions API). Seul le contenu passe en fondu ; le cadre
 * reste immobile. Le contenu est repéré par son chemin : quitter une page l'anime, mais une mise à
 * jour de la même page (filtres de l'adresse, données qui arrivent, clic sur l'écran déjà ouvert)
 * ne déclenche aucune transition, et les saisies ne sont jamais retardées.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  return (
    <ViewTransition key={pathname} enter="page" exit="page" default="none">
      <div>{children}</div>
    </ViewTransition>
  );
}
