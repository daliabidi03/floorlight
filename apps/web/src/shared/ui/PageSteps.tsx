import { ChevronDown } from "lucide-react";
import { useId, useState } from "react";

import { classNames } from "@/shared/lib/class-names";
import { arePageStepsOpen, rememberPageSteps } from "@/shared/lib/hidden-page-steps";

/**
 * « Comment faire » (EXT-250) : les gestes de la page, numérotés, sur une ligne sous le titre, en
 * colonne sur téléphone. Replié tant que le lecteur ne l'ouvre pas ; ouvert, il le reste pour cette page. Il
 * remplace les modes d'emploi que chaque page écrivait à sa façon.
 */
export function PageSteps({ pathname, steps }: { pathname: string; steps: readonly string[] }) {
  const [isOpen, setIsOpen] = useState(() => arePageStepsOpen(pathname));
  const listId = useId();
  return (
    <div
      data-page-steps=""
      className="mt-1 flex flex-col gap-x-5 gap-y-2 lg:flex-row lg:items-center"
    >
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={listId}
        onClick={() => {
          rememberPageSteps(pathname, !isOpen);
          setIsOpen(!isOpen);
        }}
        className="inline-flex min-h-(--control-sm) shrink-0 items-center gap-1 self-start rounded-field text-sm font-medium text-accent-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent lg:self-auto"
      >
        Comment faire
        <ChevronDown
          size={16}
          aria-hidden="true"
          className={classNames(
            "transition-transform motion-reduce:transition-none",
            isOpen && "rotate-180",
          )}
        />
      </button>
      <ol
        id={listId}
        hidden={!isOpen}
        aria-label="Comment faire"
        className={classNames(
          "min-w-0 flex-col gap-x-5 gap-y-2 md:flex-row md:flex-wrap",
          isOpen && "flex",
        )}
      >
        {steps.map((step, index) => (
          <li key={step} className="flex items-center gap-2 text-sm text-text">
            <span
              aria-hidden="true"
              className="flex size-6 shrink-0 items-center justify-center rounded-full bg-accent/12 font-numeric text-xs font-semibold text-accent-text"
            >
              {index + 1}
            </span>
            {step}
          </li>
        ))}
      </ol>
    </div>
  );
}
