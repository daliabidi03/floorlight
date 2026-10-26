/**
 * Ratio de contraste WCAG 2.2 entre deux couleurs hexadécimales (#RRGGBB).
 * Seuils AA : 4,5 pour le texte normal, 3 pour le grand texte et les éléments d'interface.
 * Source : https://www.w3.org/TR/WCAG22/#dfn-contrast-ratio
 */

export const AA_NORMAL_TEXT = 4.5;
export const AA_LARGE_TEXT_AND_UI = 3;

const LINEAR_THRESHOLD = 0.04045;

function channelToLinear(channel: number): number {
  const srgb = channel / 255;
  return srgb <= LINEAR_THRESHOLD ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(hexColor: string): number {
  const match = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hexColor.trim());
  if (match === null) {
    throw new Error(`Couleur invalide : ${hexColor} (format attendu #RRGGBB)`);
  }
  const [red, green, blue] = [match[1], match[2], match[3]].map((part) =>
    channelToLinear(parseInt(part ?? "0", 16)),
  ) as [number, number, number];
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

export function contrastRatio(foreground: string, background: string): number {
  const [lighter, darker] = [relativeLuminance(foreground), relativeLuminance(background)].sort(
    (first, second) => second - first,
  ) as [number, number];
  return (lighter + 0.05) / (darker + 0.05);
}
