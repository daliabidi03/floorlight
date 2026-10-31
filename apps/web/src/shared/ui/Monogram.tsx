import { classNames } from "@/shared/lib/class-names";
import { lettersOf, toneOf } from "@/shared/lib/monogram";

/**
 * Pastille d'un instrument (refonte 2) : un monogramme généré à partir du symbole, jamais le logo
 * d'une marque. Décoratif : le nom et le symbole sont écrits à côté.
 */
export function Monogram({ symbol, size = "md" }: { symbol: string; size?: "sm" | "md" | "lg" }) {
  const tone = toneOf(symbol);
  return (
    <span
      aria-hidden="true"
      className={classNames(
        "inline-flex shrink-0 items-center justify-center rounded-full font-numeric tracking-tight",
        size === "sm" && "size-7 text-[10px]",
        size === "md" && "size-9 text-xs",
        size === "lg" && "size-12 text-sm",
      )}
      style={{
        backgroundColor: `color-mix(in oklab, var(${tone}) 22%, var(--surface-1))`,
        color: "var(--text)",
        boxShadow: `inset 0 0 0 1px color-mix(in oklab, var(${tone}) 55%, transparent)`,
      }}
    >
      {lettersOf(symbol)}
    </span>
  );
}
