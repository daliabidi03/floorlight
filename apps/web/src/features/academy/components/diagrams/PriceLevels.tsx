import { classNames } from "@/shared/lib/class-names";

export interface PriceLevel {
  key: string;
  label: string;
  price: number;
  priceText: string;
  tone: "gain" | "loss" | "neutral" | "accent";
}

const TONE_CLASSES = {
  gain: "bg-gain",
  loss: "bg-loss",
  neutral: "bg-text-muted",
  accent: "bg-accent",
};

const PADDING_RATIO = 0.08;

/**
 * Des niveaux de prix sur une même échelle verticale (stop-loss, prix d'achat, objectif…), du plus
 * haut au plus bas : la distance entre deux traits est celle entre deux prix.
 */
export function PriceLevels({ label, levels }: { label: string; levels: PriceLevel[] }) {
  const prices = levels.map((level) => level.price);
  const highest = Math.max(...prices);
  const lowest = Math.min(...prices);
  const padding = Math.max((highest - lowest) * PADDING_RATIO, Math.abs(highest) * 0.001, 0.01);
  const top = highest + padding;
  const span = top - (lowest - padding);
  const sorted = [...levels].sort((first, second) => second.price - first.price);
  return (
    <ol aria-label={label} className="relative h-48 border-l border-border pl-4">
      {sorted.map((level) => (
        <li
          key={level.key}
          className="absolute inset-x-0 flex -translate-y-1/2 items-center gap-2 text-sm"
          style={{ top: `${String(((top - level.price) / span) * 100)}%` }}
        >
          <span
            aria-hidden="true"
            className={classNames("h-0.5 w-8 shrink-0", TONE_CLASSES[level.tone])}
          />
          <span className="text-text">{level.label}</span>
          <span className="font-numeric text-text-muted">{level.priceText}</span>
        </li>
      ))}
    </ol>
  );
}
