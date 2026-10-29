import type { HTMLAttributes } from "react";

import { classNames } from "@/shared/lib/class-names";

/** Sens du dernier mouvement d'un prix. */
export type PriceMove = "up" | "down" | "unchanged";

const FLASH: Record<PriceMove, string> = {
  up: "animate-flash-up",
  down: "animate-flash-down",
  unchanged: "",
};

/**
 * Flash d'un prix (docs/02 §4, élément 8) : la case s'éclaire 300 ms en vert ou en rouge à chaque
 * mouvement. Le flash repart à chaque nouvelle cotation (`token` : son numéro de séquence) et
 * disparaît avec moins d'animations ; le sens se lit aussi dans la variation, flèche et signe.
 */
export function PriceFlash({
  move,
  token,
  className,
  ...rest
}: HTMLAttributes<HTMLSpanElement> & { move: PriceMove; token: number | string }) {
  return (
    <span key={token} className={classNames("rounded-field", FLASH[move], className)} {...rest} />
  );
}
