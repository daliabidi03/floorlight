import { m, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

import { classNames } from "@/shared/lib/class-names";
import { DURATION, EASE, REDUCED_FADE } from "@/shared/ui/motion/motion-tokens";

export type StationState = "waiting" | "reached" | "skipped";

/**
 * Une étape du chemin d'un ordre (chapitre « L'ordre ») : son numéro, son nom et, une fois
 * atteinte, ce qui s'y passe, avec les chiffres de l'API. Le contenu prend sa place dès que
 * le résultat arrive, invisible tant que l'étape n'est pas atteinte : son apparition ne déplace
 * rien (aucun décalage de mise en page).
 */
export function OrderStation({
  number,
  title,
  state,
  isCurrent,
  skippedText,
  children,
}: {
  number: number;
  title: string;
  state: StationState;
  isCurrent: boolean;
  skippedText: string;
  children: ReactNode;
}) {
  const isReduced = useReducedMotion() === true;
  const isReached = state === "reached";
  return (
    <li
      aria-current={isCurrent ? "step" : undefined}
      className={classNames(
        "relative flex min-h-48 flex-col gap-2 rounded-card border bg-surface-1 p-4 transition-[border-color,box-shadow] duration-[var(--duration-standard)]",
        isReached ? "border-border" : "border-dashed border-border",
        isCurrent && "border-accent shadow-[0_0_28px_-10px_var(--accent)]",
      )}
    >
      <p className="flex items-center gap-2">
        <span
          aria-hidden="true"
          className={classNames(
            "flex size-7 items-center justify-center rounded-full border font-numeric text-xs",
            isReached
              ? "border-accent bg-accent text-accent-contrast"
              : "border-border text-text-muted",
          )}
        >
          {number}
        </span>
        <span className="text-sm font-semibold">{title}</span>
      </p>
      <div className="relative">
        <m.div
          className={classNames("flex flex-col gap-1 text-sm", !isReached && "invisible")}
          initial={false}
          animate={{ opacity: isReached ? 1 : 0 }}
          transition={{
            duration: isReduced ? REDUCED_FADE : DURATION.standard,
            ease: [...EASE.enter],
          }}
        >
          {children}
        </m.div>
        {!isReached && (
          <p className="absolute inset-x-0 top-0 text-sm text-text-muted">
            {state === "skipped" ? skippedText : "en attente"}
          </p>
        )}
      </div>
    </li>
  );
}
