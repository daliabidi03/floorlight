import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router";

import { dashboardRoleOf } from "@/features/dashboard/utils/dashboard-role";
import { useCurrentUser } from "@/features/auth/hooks/useCurrentUser";
import { Button } from "@/shared/ui/Button";

import { useTourStore } from "../hooks/useTourStore";
import { roleStepsFor, stepsFor } from "../utils/tour-steps";
import { TourSpotlight } from "./TourSpotlight";

/** Assez pour lire une étape à voix haute pendant la soutenance. */
const DEMO_STEP_MS = 8_000;

/**
 * La visite guidée (EXT-13) : un panneau non bloquant, le titre reçoit le focus à chaque étape pour
 * que le lecteur d'écran l'annonce. Échap met en pause ; le menu la reprend à la même étape. Elle
 * ne fait que naviguer : elle n'écrit jamais rien.
 */
export function GuidedTour() {
  const { status, stepIndex, isDemo, goTo, pause, finish } = useTourStore();
  const { account, hasPermission } = useCurrentUser();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const title = useRef<HTMLHeadingElement>(null);
  // Le parcours du rôle (EXT-125) ; le mode démonstration de la soutenance montre tout
  const steps = isDemo
    ? stepsFor(hasPermission)
    : roleStepsFor(dashboardRoleOf(account?.roles ?? []), hasPermission);
  const step = steps[Math.min(stepIndex, steps.length - 1)];
  const isRunning = status === "running" && step !== undefined;
  const isLast = stepIndex >= steps.length - 1;

  useEffect(() => {
    if (isRunning && pathname !== step.path) {
      void navigate(step.path);
    }
  }, [isRunning, navigate, pathname, step]);

  useEffect(() => {
    if (isRunning) {
      title.current?.focus();
    }
  }, [isRunning, step]);

  useEffect(() => {
    if (!isRunning) {
      return undefined;
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        pause();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [isRunning, pause]);

  useEffect(() => {
    if (!isRunning || !isDemo) {
      return undefined;
    }
    const timer = setTimeout(() => {
      if (isLast) {
        finish();
      } else {
        goTo(stepIndex + 1);
      }
    }, DEMO_STEP_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [finish, goTo, isDemo, isLast, isRunning, stepIndex]);

  if (!isRunning) {
    return null;
  }
  return (
    <>
      <TourSpotlight selector={step.target} stepId={step.id} />
      <section
        aria-label="Visite guidée"
        className="fixed right-4 bottom-20 z-50 flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-3 rounded-card border border-border bg-surface-1 p-4 text-text shadow-lg md:bottom-4"
      >
        <p className="text-sm text-text-muted">
          Étape {stepIndex + 1} sur {steps.length}
          {isDemo ? " · mode démonstration" : ""}
        </p>
        <h2 ref={title} tabIndex={-1} className="font-display text-lg text-text outline-none">
          {step.title}
        </h2>
        <p className="text-sm text-text">{step.text}</p>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="ghost"
            size="sm"
            disabled={stepIndex === 0}
            onClick={() => {
              goTo(stepIndex - 1);
            }}
          >
            Précédent
          </Button>
          {isLast ? (
            <Button size="sm" onClick={finish}>
              Terminer
            </Button>
          ) : (
            <Button
              size="sm"
              onClick={() => {
                goTo(stepIndex + 1);
              }}
            >
              Suivant
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={pause}>
            Quitter
          </Button>
        </div>
      </section>
    </>
  );
}
