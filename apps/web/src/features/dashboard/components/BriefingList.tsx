import { Link } from "react-router";

import { classNames } from "@/shared/lib/class-names";
import { TrendIcon } from "@/shared/ui/TrendIcon";

import type { BriefingItem, BriefingTone } from "../utils/briefing";

const TONES: Record<BriefingTone, string> = {
  alert: "text-warning-text",
  gain: "text-gain-text",
  loss: "text-loss-text",
  neutral: "text-text",
};

/** Le sens d'un chiffre gagnant ou perdant se lit aussi sans la couleur : une flèche le précède. */
const TREND_OF_TONE: Partial<Record<BriefingTone, "up" | "down">> = { gain: "up", loss: "down" };

/** Le fait en tête de ligne, en chiffres ; la phrase ; puis le geste à faire. */
export function BriefingList({ items }: { items: BriefingItem[] }) {
  return (
    <ul className="flex flex-col divide-y divide-[var(--hairline)]">
      {items.map((item) => (
        <li
          key={item.key}
          className="grid grid-cols-1 gap-x-4 gap-y-0.5 py-3 first:pt-0 last:pb-0 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-baseline"
        >
          <p className="min-w-0 text-sm text-text-muted">
            {item.subject !== undefined && (
              <span className="font-numeric text-base text-text">{item.subject} </span>
            )}
            <span
              className={classNames(
                "inline-flex items-baseline gap-1 text-base",
                item.isFigure ? "font-numeric" : "font-medium",
                TONES[item.tone],
              )}
            >
              {item.isFigure && TREND_OF_TONE[item.tone] !== undefined && (
                <TrendIcon trend={TREND_OF_TONE[item.tone] ?? "flat"} size={14} />
              )}
              {item.lead}
            </span>{" "}
            {item.text}
          </p>
          <Link
            to={item.action.to}
            className="text-sm font-medium whitespace-nowrap text-accent-text underline-offset-4 hover:underline"
          >
            {item.action.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}
