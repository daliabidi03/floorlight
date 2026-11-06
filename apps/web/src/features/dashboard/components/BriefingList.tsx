import { Link } from "react-router";

import { classNames } from "@/shared/lib/class-names";

import type { BriefingItem, BriefingTone } from "../utils/briefing";

const TONES: Record<BriefingTone, string> = {
  alert: "text-warning-text",
  gain: "text-gain-text",
  loss: "text-loss-text",
  neutral: "text-text",
};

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
            <span
              className={classNames(
                "text-base",
                item.isFigure ? "font-numeric" : "font-medium",
                TONES[item.tone],
              )}
            >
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
