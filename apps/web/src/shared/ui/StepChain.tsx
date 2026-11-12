import { ArrowDown, ArrowRight } from "lucide-react";
import { type CSSProperties, Fragment } from "react";

import { classNames } from "@/shared/lib/class-names";

interface ChainStep {
  title: string;
  text: string;
}

/**
 * Un calcul en un schéma (EXT-69, EXT-73) : des étapes reliées par des flèches, en ligne sur grand
 * écran, en colonne sur téléphone. Une liste ordonnée : l'ordre se lit aussi sans le dessin.
 * `currentIndex` marque l'étape où l'on en est (EXT-83) : « vous êtes ici ».
 */
export function StepChain({
  steps,
  label,
  currentIndex,
  isCompactOnPhone = false,
}: {
  steps: ChainStep[];
  label: string;
  currentIndex?: number;
  /** Deux colonnes sans flèches sous 1 024 px : quatre étapes tiennent sur un écran de téléphone. */
  isCompactOnPhone?: boolean;
}) {
  // Une colonne de même largeur par étape, une étroite par flèche : rien ne saute quand un texte change
  const columns = {
    "--chain-columns": steps.map(() => "minmax(0,1fr)").join(" auto "),
  } as CSSProperties;
  return (
    <ol
      aria-label={label}
      style={columns}
      className={classNames(
        "grid items-stretch gap-2 lg:grid-cols-[var(--chain-columns)] lg:gap-3",
        isCompactOnPhone ? "grid-cols-2" : "grid-cols-1",
      )}
    >
      {steps.map((step, index) => (
        <Fragment key={step.title}>
          <li
            aria-current={index === currentIndex ? "step" : undefined}
            className={classNames(
              "flex min-w-0 flex-col gap-1 rounded-card border bg-surface-1 p-4",
              index === currentIndex ? "border-accent" : "border-border",
            )}
          >
            <span className="font-numeric text-xs text-text-muted">
              Étape {String(index + 1)} sur {String(steps.length)}
              {index === currentIndex && (
                <span className="block text-accent-text">vous êtes ici</span>
              )}
            </span>
            <span className="font-medium text-text">{step.title}</span>
            <span className="text-sm text-text-muted">{step.text}</span>
          </li>
          {index < steps.length - 1 && (
            <li
              aria-hidden="true"
              className={classNames(
                "items-center justify-center text-text-muted",
                isCompactOnPhone ? "hidden lg:flex" : "flex",
              )}
            >
              <ArrowDown size={18} className="lg:hidden" />
              <ArrowRight size={18} className="hidden lg:block" />
            </li>
          )}
        </Fragment>
      ))}
    </ol>
  );
}
