/** Les tailles d'une photo de `public/media`, pour `srcset` : « nom-560.avif 560w, … ». */
export function photoSources(
  path: string,
  widths: readonly number[],
  format: "avif" | "webp",
): string {
  return widths.map((width) => `${path}-${String(width)}.${format} ${String(width)}w`).join(", ");
}
