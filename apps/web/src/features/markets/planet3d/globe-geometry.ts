/**
 * Géométrie de la planète en 3D (EXT-11), sans WebGL : longitudes et latitudes sur la sphère unité,
 * points répartis également, arcs lumineux. Convention : le méridien 0 regarde +Z, l'est va vers
 * +X, le nord vers +Y.
 */
export type Vector3Tuple = [x: number, y: number, z: number];

const DEGREES_TO_RADIANS = Math.PI / 180;
/** L'angle d'or : les points de Fibonacci couvrent la sphère sans bandes ni pôles chargés. */
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
/** Hauteur d'un arc : plus les villes sont loin, plus il monte, sans jamais quitter la scène. */
const MAX_ARC_LIFT = 0.45;

export function toSpherePoint(longitude: number, latitude: number, radius = 1): Vector3Tuple {
  const lambda = longitude * DEGREES_TO_RADIANS;
  const phi = latitude * DEGREES_TO_RADIANS;
  return [
    radius * Math.cos(phi) * Math.sin(lambda),
    radius * Math.sin(phi),
    radius * Math.cos(phi) * Math.cos(lambda),
  ];
}

/** Longitude et latitude des `count` points de Fibonacci, répartis également sur la sphère. */
export function fibonacciCoordinates(count: number): [longitude: number, latitude: number][] {
  return Array.from({ length: count }, (_, index) => {
    const y = 1 - (2 * (index + 0.5)) / count;
    const turn = (GOLDEN_ANGLE * index) % (2 * Math.PI);
    const longitude = (turn > Math.PI ? turn - 2 * Math.PI : turn) / DEGREES_TO_RADIANS;
    return [longitude, Math.asin(y) / DEGREES_TO_RADIANS];
  });
}

/**
 * Le grand cercle entre deux points de la sphère unité, soulevé en son milieu : `segments + 1`
 * points. Le départ et l'arrivée restent posés sur les villes.
 */
export function arcPoints(from: Vector3Tuple, to: Vector3Tuple, segments: number): Vector3Tuple[] {
  const cosine = Math.min(1, Math.max(-1, from[0] * to[0] + from[1] * to[1] + from[2] * to[2]));
  const angle = Math.acos(cosine);
  const sine = Math.sin(angle);
  const lift = MAX_ARC_LIFT * (angle / Math.PI);
  return Array.from({ length: segments + 1 }, (_, index) => {
    const progress = index / segments;
    const fromShare = sine === 0 ? 1 - progress : Math.sin((1 - progress) * angle) / sine;
    const toShare = sine === 0 ? progress : Math.sin(progress * angle) / sine;
    const height = 1 + lift * Math.sin(progress * Math.PI);
    return [
      (fromShare * from[0] + toShare * to[0]) * height,
      (fromShare * from[1] + toShare * to[1]) * height,
      (fromShare * from[2] + toShare * to[2]) * height,
    ];
  });
}

/** La longitude à présenter à la caméra : le milieu des villes ouvertes, ou celle demandée sinon. */
export function facingLongitude(openLongitudes: number[], fallback: number): number {
  if (openLongitudes.length === 0) {
    return fallback;
  }
  // Moyenne sur le cercle : -170° et 170° sont voisins, leur milieu est 180°, pas 0°
  const x = openLongitudes.reduce(
    (sum, longitude) => sum + Math.cos(longitude * DEGREES_TO_RADIANS),
    0,
  );
  const y = openLongitudes.reduce(
    (sum, longitude) => sum + Math.sin(longitude * DEGREES_TO_RADIANS),
    0,
  );
  return Math.atan2(y, x) / DEGREES_TO_RADIANS;
}
