import { Play } from "lucide-react";

import { Button } from "@/shared/ui/Button";
import { ErrorState } from "@/shared/ui/ErrorState";
import { JobProgress } from "@/shared/ui/JobProgress";

import { useStressDemo } from "../hooks/useStressDemo";
import { PrincipleDiagram } from "./PrincipleDiagram";
import { StressVerdict } from "./StressVerdict";

/** Les quatre étapes du principe (EXT-161) : banque, scénario, moteur, résultat. */
const STEP_COUNT = 4;

/**
 * Le stress testing compris en cinq secondes (EXT-91, EXT-161, EXT-162) : une phrase, le principe
 * en un schéma (Banque + Scénario → Moteur → Résultat, avec les trois origines d'un scénario) et
 * une démo guidée qui lance un vrai scénario puis montre ses étapes une par une. Le détail
 * (variables, formules, sources, modèles) reste dans les onglets et derrière ⓘ.
 */
export function StressIntro() {
  const demo = useStressDemo();
  const demoSteps = demo.steps;
  // Une étape à la fois : celles qui suivent attendent leur tour
  const texts =
    demoSteps === null
      ? undefined
      : Array.from({ length: STEP_COUNT }, (_, index) =>
          index <= demo.step ? (demoSteps[index] ?? "…") : "…",
        );
  const isDemoShown = demoSteps !== null;
  return (
    <section
      aria-labelledby="stress-en-bref"
      className="flex flex-col gap-5 rounded-card border border-border bg-surface-1 p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <p id="stress-en-bref" className="max-w-2xl font-display text-2xl text-text text-balance">
          On simule une crise sur une banque pour voir si elle reste solide.
        </p>
        <Button onClick={demo.start} disabled={demo.isRunning}>
          <Play size={16} aria-hidden="true" />
          {isDemoShown ? "Rejouer la démo" : "Démo guidée"}
        </Button>
      </div>
      <PrincipleDiagram
        {...(texts === undefined ? {} : { texts })}
        {...(isDemoShown ? { currentIndex: demo.step } : {})}
      />
      <p className="text-sm text-text-muted">
        Le moteur est le même pour les trois origines : seuls les chocs changent.
      </p>
      {demo.job !== null && (
        <JobProgress
          title="Démo : hausse des taux"
          status={demo.job.status}
          progress={demo.job.progress}
          message={demo.job.message}
          error={demo.job.error}
        />
      )}
      {demo.problem !== null && <ErrorState message={demo.problem.detail} onRetry={demo.start} />}
      {isDemoShown && (
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="secondary" onClick={demo.previous} disabled={demo.step === 0}>
            Étape précédente
          </Button>
          {/* À la dernière étape, le verdict suit : plus de bouton « suivante » éteint */}
          {demo.step < STEP_COUNT - 1 && <Button onClick={demo.next}>Étape suivante</Button>}
          <span aria-live="polite" className="sr-only">
            Étape {String(demo.step + 1)} sur {String(STEP_COUNT)}
          </span>
        </div>
      )}
      {demo.run !== null && demo.step === STEP_COUNT - 1 && <StressVerdict run={demo.run} />}
    </section>
  );
}
