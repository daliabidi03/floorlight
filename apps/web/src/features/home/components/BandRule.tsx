import { revealProps } from "../utils/reveal";

/**
 * Le filet en tête d'une bande (EXT-93) : il se trace de gauche à droite quand la bande arrive, et
 * annonce la section avant ses mots. Signal de l'observateur d'apparition, aucun écouteur de plus ;
 * tracé d'emblée avec moins d'animations.
 */
export function BandRule() {
  return <span aria-hidden="true" className="d-band__rule" {...revealProps(0)} />;
}
