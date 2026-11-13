/**
 * Un lien de l'en-tête public : texte secondaire, plein quand c'est la page ouverte. Une chaîne,
 * pas une fonction de NavLink : Radix (`asChild` de l'infobulle) fusionne les classes en texte ;
 * l'état actif se lit sur `aria-current="page"`, posé par NavLink.
 */
export const NAV_LINK_CLASSES =
  "inline-flex min-h-10 items-center rounded-field px-3 text-sm whitespace-nowrap text-text-muted hover:text-text aria-[current=page]:text-text";
