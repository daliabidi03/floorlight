import { Check, Circle, LoaderCircle } from "lucide-react";

import type { JobStatus } from "@/shared/lib/api/generated/risk-lab";
import { classNames } from "@/shared/lib/class-names";

import { LAUNCH_STEPS, type StepState, stepStates } from "../utils/launch-steps";

const STATE_LABELS: Record<StepState, string> = {
  done: "faite",
  current: "en cours",
  waiting: "à venir",
};

function StepIcon({ state }: { state: StepState }) {
  if (state === "done") {
    return <Check size={16} aria-hidden="true" className="text-gain-text" />;
  }
  if (state === "current") {
    return (
      <LoaderCircle
        size={16}
        aria-hidden="true"
        className="animate-spin text-accent-text motion-reduce:animate-none"
      />
    );
  }
  return <Circle size={16} aria-hidden="true" className="text-text-muted" />;
}

/**
 * La préparation d'un stress test, étape par étape (EXT-175) : données, scénario, projection,
 * analyses. Le message du calcul est annoncé aux lecteurs d'écran à chaque étape.
 */
export function LaunchSteps({
  progress,
  status,
  message,
}: {
  progress: number;
  status: JobStatus;
  message: string;
}) {
  const states = stepStates(progress, status);
  return (
    <div className="flex flex-col gap-3">
      <ol aria-label="Préparation du stress test" className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {LAUNCH_STEPS.map((step, index) => {
          const state = states[index] ?? "waiting";
          return (
            <li
              key={step.title}
              aria-current={state === "current" ? "step" : undefined}
              className={classNames(
                "flex flex-col gap-1 rounded-card border p-3",
                state === "current" ? "border-accent" : "border-border",
              )}
            >
              <span className="flex items-center gap-2 text-sm font-medium text-text">
                <StepIcon state={state} />
                {step.title}
                <span className="sr-only">, {STATE_LABELS[state]}</span>
              </span>
              <span className="text-xs text-text-muted">{step.text}</span>
            </li>
          );
        })}
      </ol>
      <p role="status" className="text-sm text-text-muted">
        {message === "" ? "En file d'attente…" : message}
      </p>
    </div>
  );
}
