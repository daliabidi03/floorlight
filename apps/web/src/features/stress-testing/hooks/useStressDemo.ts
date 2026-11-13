import { useState } from "react";

import { demoSteps } from "../utils/verdict";
import { useFollowedRiskJob } from "./useFollowedRiskJob";
import { useStressGuide } from "./useStressGuide";
import { useStartStress, useStressRun } from "./useStressTests";

/** La démo guidée (EXT-91) : un scénario prêt, sur une banque du panel. */
export const DEMO_BANK = "CONVENTIONAL-SECTOR";
export const DEMO_SCENARIO = "RATE_SHOCK";
const LAST_STEP = 3;

/**
 * La démo guidée du stress testing (EXT-91) : lance la hausse des taux sur les banques
 * conventionnelles tunisiennes, suit le calcul, puis raconte ses quatre étapes une par une. Le
 * calcul est un vrai stress test de risk-lab : il rejoint « Mes analyses » comme les autres.
 */
export function useStressDemo() {
  const stress = useStartStress();
  const { job } = useFollowedRiskJob(stress.jobId, stress.refresh);
  const runId = job?.status === "SUCCEEDED" ? job.resultId : null;
  const { run } = useStressRun(runId);
  const { guide } = useStressGuide();
  const [step, setStep] = useState(0);
  const steps = run === null || guide === null ? null : demoSteps(run, guide.indicators);
  const isRunning =
    stress.isStarting || (job !== null && (job.status === "QUEUED" || job.status === "RUNNING"));
  return {
    start: () => {
      setStep(0);
      stress.start([DEMO_BANK], [DEMO_SCENARIO]);
    },
    isRunning,
    /** Le calcul suivi, tant qu'il n'a pas réussi (sa progression, ou ce qui a échoué). */
    job: job !== null && job.status !== "SUCCEEDED" ? job : null,
    problem: stress.problem,
    run,
    steps,
    step,
    next: () => {
      setStep((current) => Math.min(current + 1, LAST_STEP));
    },
    previous: () => {
      setStep((current) => Math.max(current - 1, 0));
    },
  };
}
