import { PriceFlash } from "@/shared/ui/motion/PriceFlash";

import type { LiveQuote } from "../api/quote-store";
import { formatPrice } from "../utils/price-format";

/**
 * Dernier prix, qui s'éclaire 300 ms en vert ou en rouge à chaque mouvement (docs/02 §4). Le flash
 * redémarre à chaque cotation (clé = numéro de séquence) et disparaît si l'utilisateur a demandé
 * moins d'animations (prefers-reduced-motion). Le sens est aussi lisible dans la variation.
 */
export function LivePrice({ live, tickSize }: { live: LiveQuote; tickSize: string }) {
  return (
    <PriceFlash
      move={live.move}
      token={live.quote.sequence}
      data-generated-at={live.quote.generatedAt}
      className="px-1 font-numeric"
    >
      {formatPrice(live.quote.price, tickSize)}
    </PriceFlash>
  );
}
