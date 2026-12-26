/** Géométrie de la tour du capital : dix étages, un par tranche de 10 % du portefeuille. */
export const FLOORS = 10;
export const FLOOR_HEIGHT = 20;
export const FLOOR_PITCH = 25;
export const TOWER_BASE = 284;
/** Une part infime reste visible. */
const MIN_BAND = 3;

/** La tour s'arrête à 100 % : au-delà, seul le nombre écrit continue. */
export function clampShare(share: number): number {
  return Math.min(Math.max(share, 0), 1);
}

/** Hauteur, dans le dessin, d'une part du portefeuille ; les joints entre étages ne comptent pas. */
export function shareY(share: number): number {
  const floors = clampShare(share) * FLOORS;
  const floor = Math.min(Math.floor(floors + 1e-9), FLOORS - 1);
  return TOWER_BASE - floor * FLOOR_PITCH - (floors - floor) * FLOOR_HEIGHT;
}

/** La bande allumée entre deux parts. */
export function towerBand(from: number, to: number): { y: number; height: number } {
  if (clampShare(to) <= clampShare(from)) {
    return { y: shareY(from), height: 0 };
  }
  const height = Math.max(shareY(from) - shareY(to), MIN_BAND);
  return { y: shareY(from) - height, height };
}
