import { Play } from "lucide-react";

import { Button } from "@/shared/ui/Button";
import { ErrorState } from "@/shared/ui/ErrorState";
import { JobProgress } from "@/shared/ui/JobProgress";
import { StepChain } from "@/shared/ui/StepChain";

import { useStressDemo } from "../hooks/useStressDemo";
import { StressVerdict } from "./StressVerdict";

/** Le schéma du stress testing (EXT-91), une étape par case ; la démo remplace chaque texte. */
const STEPS = [
  { title: "Banque", text: "Ses bilans de départ." },
  { title: "Crise (choc)", text: "Un scénario défavorable." },
  { title: "Effets sur ses indicateurs", text: "Solvabilité, liquidité…" },
  { title: "Verdict", text: "Résiste ou fragile." },
];

/**
 * Le stress testing compris en cinq secondes (EXT-91) : une phrase, le schéma en quatre étapes et
 * une démo guidée qui lance un vrai scénario puis montre ses étapes une par une. Le détail
 * (variables, formules, sources, modèles) reste dans les onglets et derrière ⓘ.
 */
export function StressIntro() {
  const demo = useStressDemo();
  const steps =
    demo.steps === null
      ? STEPS
      : STEPS.map((step, index) => ({
          title: step.title,
          // Une étape à la fois : celles qui suivent attendent leur tour
          text: index <= demo.step ? (demo.steps?.[index] ?? step.text) : "…",
        }));
  const isDemoShown = demo.steps !== null;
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
      <StepChain
        label="Les quatre étapes d'un stress test"
        steps={steps}
        currentIndex={isDemoShown ? demo.step : undefined}
        isCompactOnPhone
      />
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
          {demo.step < STEPS.length - 1 && <Button onClick={demo.next}>Étape suivante</Button>}
          <span aria-live="polite" className="sr-only">
            Étape {String(demo.step + 1)} sur {String(STEPS.length)}
          </span>
        </div>
      )}
      {demo.run !== null && demo.step === STEPS.length - 1 && <StressVerdict run={demo.run} />}
    </section>
  );
}
