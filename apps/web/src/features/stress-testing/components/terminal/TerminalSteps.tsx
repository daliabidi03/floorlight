import { Check } from "lucide-react";

import { classNames } from "@/shared/lib/class-names";

import { TERMINAL_STEPS, type TerminalStepStatus } from "../../utils/terminal";

const STATUS_WORDS: Record<TerminalStepStatus, string> = {
  done: "terminée",
  active: "en cours",
  upcoming: "à venir",
};

/**
 * La barre d'étapes du terminal (EXT-213) : Configuration, Scénario, Simulation, Résultats, Analyse
 * IA. Une étape faite porte une coche, l'étape en cours est pleine, les suivantes attendent ; chaque
 * état est aussi dit en mots aux lecteurs d'écran (jamais la couleur seule). Elle suit l'écran : les
 * choix faits, le calcul en cours, le résultat, les explications.
 */
export function TerminalSteps({ statuses }: { statuses: TerminalStepStatus[] }) {
  return (
    // Une zone qui défile sur téléphone se prend au clavier (axe, EXT-241 V-20). relative : les
    // textes pour lecteurs d'écran (sr-only, en position absolue) restent dans la zone qui défile au
    // lieu d'élargir la page à 390 px
    <div
      role="region"
      aria-label="Étapes du stress test"
      tabIndex={0}
      className="relative min-w-0 overflow-x-auto pb-1 [scrollbar-width:none]"
    >
      <ol aria-label="Étapes du stress test" className="flex w-max min-w-full items-center gap-2">
        {TERMINAL_STEPS.map((label, index) => {
          const status = statuses[index] ?? "upcoming";
          return (
            <li
              key={label}
              aria-current={status === "active" ? "step" : undefined}
              className="flex min-w-max flex-1 items-center gap-2"
            >
              <span
                aria-hidden="true"
                className={classNames(
                  "flex size-7 shrink-0 items-center justify-center rounded-full border font-numeric text-xs",
                  status === "active" && "border-gain bg-gain text-bg",
                  status === "done" && "border-gain text-gain-text",
                  status === "upcoming" && "border-border text-text-muted",
                )}
              >
                {status === "done" ? <Check size={14} /> : String(index + 1)}
              </span>
              <span
                className={classNames(
                  "text-sm whitespace-nowrap",
                  status === "active" ? "font-semibold text-gain-text" : "",
                  status === "done" ? "text-text" : "",
                  status === "upcoming" ? "text-text-muted" : "",
                )}
              >
                {label}
                <span className="sr-only"> : {STATUS_WORDS[status]}</span>
              </span>
              {index < TERMINAL_STEPS.length - 1 && (
                <span
                  aria-hidden="true"
                  className={classNames(
                    "h-px min-w-4 flex-1",
                    status === "done" ? "bg-gain/60" : "bg-border",
                  )}
                />
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
