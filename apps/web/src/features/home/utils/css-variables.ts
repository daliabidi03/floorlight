import type { CSSProperties } from "react";

/** Des propriétés CSS personnalisées (`--d`, `--i`) passées à l'attribut `style` d'un élément. */
export function cssVariables(values: Record<`--${string}`, string | number>): CSSProperties {
  return values;
}
