/** Le côté de l'image servie : 96 px ; la mesure se fait à cette taille. */
const SIDE_PX = 96;
/** Un point compte comme du dessin au-delà de cette opacité. */
const VISIBLE_ALPHA = 24;
/** La part du carré qu'un logo peut occuper, et l'agrandissement le plus fort. */
const TARGET_SHARE = 0.94;
const MAX_SCALE = 1.35;

/** L'échelle qui fait tenir le dessin (sa largeur et sa hauteur, en part du carré) sans le couper. */
export function scaleOf(width: number, height: number): number {
  const longest = Math.max(width, height);
  return longest <= 0 ? 1 : Math.min(MAX_SCALE, Math.max(1, TARGET_SHARE / longest));
}

const KNOWN_SCALES = new Map<string, number>();

/**
 * Le remplissage d'un logo selon sa forme : la marge transparente de l'image est mesurée une fois,
 * puis reprise ; une photo ou un drapeau, opaque jusqu'au bord, garde l'échelle 1.
 */
export function measureLogoScale(url: string, image: HTMLImageElement): number {
  const known = KNOWN_SCALES.get(url);
  if (known !== undefined) {
    return known;
  }
  const canvas = document.createElement("canvas");
  canvas.width = SIDE_PX;
  canvas.height = SIDE_PX;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (context === null) {
    return 1;
  }
  context.drawImage(image, 0, 0, SIDE_PX, SIDE_PX);
  const { data } = context.getImageData(0, 0, SIDE_PX, SIDE_PX);
  let [left, right, top, bottom] = [SIDE_PX, -1, SIDE_PX, -1];
  for (let y = 0; y < SIDE_PX; y += 1) {
    for (let x = 0; x < SIDE_PX; x += 1) {
      if ((data[(y * SIDE_PX + x) * 4 + 3] ?? 0) > VISIBLE_ALPHA) {
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
    }
  }
  const scale = scaleOf((right - left + 1) / SIDE_PX, (bottom - top + 1) / SIDE_PX);
  KNOWN_SCALES.set(url, scale);
  return scale;
}
