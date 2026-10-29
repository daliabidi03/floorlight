/**
 * Tokens de mouvement (docs/02 §8 bis), pour Motion : mêmes valeurs que styles/tokens.css, en
 * secondes et en courbes de Bézier (vérifié par motion-tokens.test.ts). Un seul système, réutilisé
 * partout ; quand l'utilisateur demande moins d'animations, tout devient un fondu court.
 */

/** Durées, en secondes. */
export const DURATION = {
  /** Survol, pression, focus. */
  fast: 0.12,
  /** Apparition d'un élément, changement d'état. */
  standard: 0.22,
  /** Transition de page, graphique qui se dessine, compteur. */
  ample: 0.42,
} as const;

/** Courbes d'accélération nommées (cubic-bezier). */
export const EASE = {
  standard: [0.2, 0, 0, 1],
  enter: [0, 0, 0.2, 1],
  exit: [0.4, 0, 1, 1],
  emphasized: [0.3, 0, 0, 1],
} as const satisfies Record<string, readonly [number, number, number, number]>;

/** Décalage entre deux éléments d'une cascade, en secondes. */
export const STAGGER_STEP = 0.04;

/** Fondu court qui remplace tout mouvement avec prefers-reduced-motion, en secondes. */
export const REDUCED_FADE = 0.12;

/** Montée d'un élément qui apparaît, en pixels : assez pour guider l'œil, jamais pour distraire. */
export const RISE_DISTANCE = 8;
