const PHOTO = "/media/accueil/tours-1920.webp";

/** Les pages d'entrée de la partie publique, celles du menu et du pied de page. */
const HUB_PATHS = ["/markets", "/discover", "/learn", "/sources", "/about"];

/**
 * Le fond de l'en-tête des pages d'entrée (ADR-116) : les tours de l'accueil, très éclaircies, à
 * droite du titre. Décoratif, et seulement à partir de 1 024 px : plus étroit, l'image, masquée, n'est
 * pas chargée.
 */
export function PublicBackdrop({ pathname }: { pathname: string }) {
  if (!HUB_PATHS.includes(pathname)) {
    return null;
  }
  return (
    <img
      src={PHOTO}
      alt=""
      aria-hidden="true"
      width={1920}
      height={1080}
      loading="lazy"
      decoding="async"
      className="public-backdrop pointer-events-none absolute top-0 right-0 -z-10 hidden h-60 w-3/5 object-cover lg:block"
    />
  );
}
