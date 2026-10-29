import { m, type Transition, useReducedMotion } from "motion/react";

import { DURATION, EASE } from "@/shared/ui/motion/motion-tokens";

import { linePath, rangeOf, yOf } from "../utils/price-path";

const BOX = { width: 600, height: 220, padding: 16 };
const BASE_PRICE = 100;

/**
 * Graphique de la trajectoire (chapitre « Le prix ») : la courbe des points arrivés, le dernier
 * allumé, et la ligne de départ (base 100). Un nouveau tirage transforme l'ancienne courbe en la
 * nouvelle (même nombre de points). Décoratif pour les lecteurs d'écran : l'alternative
 * textuelle du cadre dit la même chose en mots.
 */
export function PricePathChart({
  prices,
  arrived,
  isMorphing,
}: {
  prices: number[];
  arrived: number;
  isMorphing: boolean;
}) {
  const isReduced = useReducedMotion() === true;
  // La trajectoire part de 100 : la ligne de départ est toujours dans l'échelle
  const range = rangeOf(prices);
  const path = linePath(prices, BOX, arrived);
  const lastIndex = Math.max(0, Math.min(arrived, prices.length) - 1);
  const last = prices[lastIndex] ?? BASE_PRICE;
  const step = prices.length > 1 ? BOX.width / (prices.length - 1) : 0;
  const baseY = yOf(BASE_PRICE, range, BOX);
  const transition: Transition =
    isMorphing && !isReduced
      ? { duration: DURATION.ample, ease: [...EASE.emphasized] }
      : { duration: 0 };
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${String(BOX.width)} ${String(BOX.height)}`}
      className="aspect-[600/220] h-auto w-full overflow-visible"
    >
      <line
        x1={0}
        x2={BOX.width}
        y1={baseY}
        y2={baseY}
        className="stroke-border"
        strokeDasharray="4 6"
        vectorEffect="non-scaling-stroke"
      />
      <m.path
        d={path}
        animate={{ d: path }}
        transition={transition}
        fill="none"
        className="stroke-accent"
        strokeWidth={2}
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
      <m.circle
        r={4}
        animate={{ cx: lastIndex * step, cy: yOf(last, range, BOX) }}
        transition={transition}
        className="fill-accent"
      />
    </svg>
  );
}
