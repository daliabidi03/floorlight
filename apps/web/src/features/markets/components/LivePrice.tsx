import { classNames } from "@/shared/lib/class-names";

import type { LiveQuote } from "../api/quote-store";
import { formatPrice } from "../utils/price-format";

const FLASH: Record<LiveQuote["move"], string> = {
  up: "animate-flash-up",
  down: "animate-flash-down",
  unchanged: "",
};

/**
 * Dernier prix, qui s'éclaire 300 ms en vert ou en rouge à chaque mouvement (docs/02 §4). Le flash
 * redémarre à chaque cotation (clé = numéro de séquence) et disparaît si l'utilisateur a demandé
 * moins d'animations (prefers-reduced-motion). Le sens est aussi lisible dans la variation.
 */
export function LivePrice({ live, tickSize }: { live: LiveQuote; tickSize: string }) {
  return (
    <span
      key={live.quote.sequence}
      data-generated-at={live.quote.generatedAt}
      className={classNames("rounded-field px-1 font-numeric", FLASH[live.move])}
    >
      {formatPrice(live.quote.price, tickSize)}
    </span>
  );
}
