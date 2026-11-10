import { toneOf } from "@/shared/lib/monogram";

/** Les lettres prennent 40 % du diamètre : lisibles, jamais collées au bord. */
const LETTER_RATIO = 0.4;

/**
 * Pastille d'un instrument sans image (refonte 2, EXT-65) : des initiales sur une teinte tirée du
 * symbole, toujours la même pour un même instrument, jamais le logo d'une marque. Décorative : le
 * nom et le symbole sont écrits à côté.
 */
export function Monogram({
  symbol,
  letters,
  size,
}: {
  symbol: string;
  letters: string;
  /** Diamètre en pixels, le même que l'image qu'elle remplace : rien ne bouge. */
  size: number;
}) {
  const tone = toneOf(symbol);
  return (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 items-center justify-center rounded-full font-numeric tracking-tight"
      style={{
        width: size,
        height: size,
        fontSize: Math.round(size * LETTER_RATIO),
        backgroundColor: `color-mix(in oklab, var(${tone}) 22%, var(--surface-1))`,
        color: "var(--text)",
        boxShadow: `inset 0 0 0 1px color-mix(in oklab, var(${tone}) 55%, transparent)`,
      }}
    >
      {letters}
    </span>
  );
}
