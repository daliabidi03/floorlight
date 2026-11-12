import { useLayoutEffect } from "react";

/** Posé sur <html> : le registre « Didone » s'étend à la barre, au pied de page et aux fiches. */
const HOME_MARK = "data-home";

/**
 * Marque le document pendant que l'accueil est affiché (ADR-063 D3) : ses couleurs et sa police
 * valent aussi pour la barre de navigation, le pied de page et les fiches ouvertes par « ? »,
 * rendues hors de la page. Posé avant le premier affichage, retiré en quittant l'accueil : le
 * reste du site ne change pas.
 */
export function useHomeMark() {
  useLayoutEffect(() => {
    const html = document.documentElement;
    html.setAttribute(HOME_MARK, "");
    return () => {
      html.removeAttribute(HOME_MARK);
    };
  }, []);
}
