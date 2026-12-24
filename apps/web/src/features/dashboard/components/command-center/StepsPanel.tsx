import { ArrowRight } from "lucide-react";
import { Link } from "react-router";

import type { NextStepLine } from "../../utils/next-step-text";
import { ZONE_PANEL } from "./zone-styles";
import { ZoneHeading } from "./ZoneHeading";

/** Trois liens numérotés au plus, chacun avec une ligne de contexte : la suite, pour tous les rôles. */
export function StepsPanel({
  id,
  title,
  lines,
}: {
  id: string;
  title: string;
  lines: NextStepLine[];
}) {
  return (
    <section aria-labelledby={id} className={`${ZONE_PANEL} bg-surface-1 px-5 py-4 lg:col-span-5`}>
      <ZoneHeading id={id} title={title} />
      <ol className="flex flex-1 flex-col">
        {lines.map((line, index) => (
          <li key={line.to} className="flex flex-1 border-t border-hairline first:border-t-0">
            <Link
              to={line.to}
              className="flex flex-1 items-center gap-4 rounded-field py-4 text-text hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <span
                aria-hidden="true"
                className="flex size-9 shrink-0 items-center justify-center rounded-full bg-pill-active font-numeric text-sm font-semibold text-pill-active-text"
              >
                {index + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-base font-semibold">{line.title}</span>
                <span className="block text-sm text-text-muted">{line.context}</span>
              </span>
              <ArrowRight size={16} aria-hidden="true" className="shrink-0 text-text-muted" />
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
