import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";

import { Button } from "@/shared/ui/Button";
import { classNames } from "@/shared/lib/class-names";

/** Une étape : son titre, sa formule, son chiffre, pourquoi, et sa source s'il y a lieu. */
export interface GuidedStep {
  title: string;
  formula: string;
  example: string;
  explanation: string;
  source?: string;
}

/**
 * Le parcours guidé (EXT-137, EXT-142) : de la donnée brute au verdict, une étape à la fois, avec sa
 * formule et son chiffre calculés par le risk-lab sur un vrai exemple. Pour quelqu'un qui n'y
 * connaît rien : on avance au bouton, on revient en arrière, le rang de l'étape reste visible.
 */
export function GuidedPath({
  steps,
  exampleBank,
  exampleScenario,
}: {
  steps: GuidedStep[];
  /** Sur quoi l'exemple est calculé : banque et scénario, ou portefeuille. */
  exampleBank: string;
  exampleScenario: string;
}) {
  const [index, setIndex] = useState(0);
  const step = steps[index];
  if (step === undefined) {
    return null;
  }
  return (
    <section aria-labelledby="parcours-guide" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id="parcours-guide" className="text-base text-text">
          Parcours guidé
        </h3>
        <p className="text-xs text-text-muted">
          {exampleBank} · {exampleScenario}
        </p>
      </div>
      <ol aria-label="Étapes du calcul" className="flex gap-1.5">
        {steps.map((item, position) => (
          <li key={item.title} className="flex-1">
            <button
              type="button"
              aria-current={position === index ? "step" : undefined}
              aria-label={`Étape ${String(position + 1)} : ${item.title}`}
              onClick={() => {
                setIndex(position);
              }}
              className={classNames(
                "block h-6 w-full rounded-full border-y-9 border-transparent bg-clip-padding focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                position <= index ? "bg-accent" : "bg-surface-2",
              )}
            />
          </li>
        ))}
      </ol>
      <div aria-live="polite" className="flex min-h-36 flex-col gap-2">
        <p className="text-xs text-text-muted">
          Étape {index + 1} sur {steps.length}
        </p>
        <p className="text-lg text-text">{step.title}</p>
        <p className="rounded-field bg-surface-2 px-3 py-2 font-numeric text-sm text-text">
          {step.formula}
        </p>
        <p className="font-numeric text-base text-accent-text">{step.example}</p>
        <p className="text-sm text-text-muted">{step.explanation}</p>
        {step.source !== undefined && (
          <p className="text-xs text-text-muted">Source : {step.source}</p>
        )}
      </div>
      <div className="flex gap-2">
        <Button
          variant="secondary"
          size="sm"
          icon={<ChevronLeft size={16} aria-hidden="true" />}
          disabled={index === 0}
          onClick={() => {
            setIndex(index - 1);
          }}
        >
          Précédent
        </Button>
        <Button
          size="sm"
          icon={<ChevronRight size={16} aria-hidden="true" />}
          disabled={index === steps.length - 1}
          onClick={() => {
            setIndex(index + 1);
          }}
        >
          Étape suivante
        </Button>
      </div>
    </section>
  );
}
