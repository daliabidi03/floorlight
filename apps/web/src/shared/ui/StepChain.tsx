import { ArrowDown, ArrowRight } from "lucide-react";
import { type CSSProperties, Fragment } from "react";

interface ChainStep {
  title: string;
  text: string;
}

/**
 * Un calcul en un schéma (EXT-69, EXT-73) : des étapes reliées par des flèches, en ligne sur grand
 * écran, en colonne sur téléphone. Une liste ordonnée : l'ordre se lit aussi sans le dessin.
 */
export function StepChain({ steps, label }: { steps: ChainStep[]; label: string }) {
  // Une colonne par étape et une par flèche
  const columns = { "--chain-columns": String(steps.length * 2 - 1) } as CSSProperties;
  return (
    <ol
      aria-label={label}
      style={columns}
      className="grid grid-cols-1 items-stretch gap-2 lg:grid-cols-[repeat(var(--chain-columns),auto)] lg:gap-3"
    >
      {steps.map((step, index) => (
        <Fragment key={step.title}>
          <li className="flex min-w-0 flex-col gap-1 rounded-card border border-border bg-surface-1 p-4 lg:max-w-64">
            <span className="font-numeric text-xs text-text-muted">
              Étape {String(index + 1)} sur {String(steps.length)}
            </span>
            <span className="font-medium text-text">{step.title}</span>
            <span className="text-sm text-text-muted">{step.text}</span>
          </li>
          {index < steps.length - 1 && (
            <li aria-hidden="true" className="flex items-center justify-center text-text-muted">
              <ArrowDown size={18} className="lg:hidden" />
              <ArrowRight size={18} className="hidden lg:block" />
            </li>
          )}
        </Fragment>
      ))}
    </ol>
  );
}
