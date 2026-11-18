import { ArrowDown, ArrowRight, Plus } from "lucide-react";
import { Fragment } from "react";

import { classNames } from "@/shared/lib/class-names";

import { SCENARIO_SOURCES } from "../utils/scenario-sources";

const STEPS = [
  { title: "Banque", text: "Ses comptes publiés : fonds propres, crédits, dépôts." },
  { title: "Scénario", text: "Une origine au choix :" },
  { title: "Moteur", text: "Le même calcul pour tous, année par année : crédit, marché, revenus." },
  { title: "Résultat", text: "Solvabilité, liquidité et verdict, sur trois ans." },
] as const;

/** Entre deux étapes : « + » entre les deux entrées, une flèche ensuite. */
function Joint({ isPlus }: { isPlus: boolean }) {
  return (
    <li aria-hidden="true" className="flex items-center justify-center text-text-muted">
      {isPlus ? (
        <Plus size={18} />
      ) : (
        <>
          <ArrowDown size={18} className="lg:hidden" />
          <ArrowRight size={18} className="hidden lg:block" />
        </>
      )}
    </li>
  );
}

/**
 * Le principe d'un stress test en un schéma (EXT-161) : Banque + Scénario → Moteur → Résultat, et
 * les trois origines d'un scénario dans sa case (EXT-162). Une liste ordonnée : l'ordre se lit aussi
 * sans le dessin. La démo guidée remplace le texte de chaque étape par celui d'un vrai test, et
 * `currentIndex` marque l'étape montrée.
 */
export function PrincipleDiagram({
  texts,
  currentIndex,
}: {
  /** Le texte de chaque étape pendant la démo ; à défaut, le principe. */
  texts?: string[];
  currentIndex?: number;
}) {
  return (
    <ol
      aria-label="Le principe d'un stress test"
      className="grid grid-cols-1 items-stretch gap-2 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1.4fr)_auto_minmax(0,1fr)_auto_minmax(0,1fr)] lg:gap-3"
    >
      {STEPS.map((step, index) => (
        <Fragment key={step.title}>
          <li
            aria-current={index === currentIndex ? "step" : undefined}
            className={classNames(
              "flex min-w-0 flex-col gap-1 rounded-card border bg-surface-1 p-4",
              index === currentIndex ? "border-accent" : "border-border",
            )}
          >
            <span className="font-numeric text-xs text-text-muted">
              Étape {String(index + 1)} sur {String(STEPS.length)}
              {index === currentIndex && (
                <span className="block text-accent-text">vous êtes ici</span>
              )}
            </span>
            <span className="font-medium text-text">{step.title}</span>
            <span className="text-sm text-text-muted">{texts?.[index] ?? step.text}</span>
            {step.title === "Scénario" && texts === undefined && (
              <ul
                aria-label="Les trois origines d'un scénario"
                className="mt-1 flex flex-col gap-2"
              >
                {SCENARIO_SOURCES.map((source) => (
                  <li key={source.title} className="border-l-2 border-border pl-3 text-sm">
                    <span className="block font-medium text-text">{source.title}</span>
                    <span className="text-text-muted">{source.text}</span>
                  </li>
                ))}
              </ul>
            )}
          </li>
          {index < STEPS.length - 1 && <Joint isPlus={index === 0} />}
        </Fragment>
      ))}
    </ol>
  );
}
