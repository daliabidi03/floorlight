import { ArrowUpRight } from "lucide-react";

import { OFFICE_NAMES, ORDER_STEPS } from "../utils/trading-floor-content";

/**
 * La vie d'un ordre (EXT-97) : six étapes, chacune avec le bureau qui la tient. Une ligne du temps
 * sur grand écran, une colonne sur téléphone. Le délai de règlement-livraison cite ses sources
 * officielles.
 */
export function OrderLifeDiagram() {
  return (
    <ol
      aria-label="La vie d'un ordre"
      className="grid grid-cols-1 gap-px overflow-hidden rounded-card border border-border bg-border sm:grid-cols-2 lg:grid-cols-6"
    >
      {ORDER_STEPS.map((step, index) => (
        <li key={step.title} className="flex flex-col gap-2 bg-surface-1 p-4">
          <span className="font-display text-3xl leading-none text-accent-text">{index + 1}</span>
          <span className="text-xs text-text-muted">{OFFICE_NAMES[step.office]}</span>
          <span className="font-semibold">{step.title}</span>
          <span className="text-sm text-text-muted">{step.detail}</span>
          {step.sources !== undefined && (
            <span className="mt-auto flex flex-col gap-1 pt-1 text-xs">
              {step.sources.map((source) => (
                <a
                  key={source.href}
                  href={source.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-6 items-center gap-1 text-accent-text underline underline-offset-2"
                >
                  {source.label}
                  <ArrowUpRight aria-hidden="true" className="size-3" />
                  <span className="sr-only"> (nouvel onglet)</span>
                </a>
              ))}
            </span>
          )}
        </li>
      ))}
    </ol>
  );
}
