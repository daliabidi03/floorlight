import type { JobStatus } from "@/shared/lib/api/generated/risk-lab";

export type StepState = "done" | "current" | "waiting";

/** Le genre d'un job de stress test, tel que le risk-lab le nomme (STRESS_TEST_KIND). */
export const STRESS_TEST_KIND = "stress_test";

/** L'espace de résultats d'un stress test (EXT-176). */
export function resultsPath(runId: string): string {
  return `/stress-testing/results/${runId}`;
}

/**
 * Les étapes d'un stress test (EXT-175). Chacune commence à l'avancement que le risk-lab annonce
 * (`RunStep`, stress_test_service.py) : l'écran la lit à l'avancement du job.
 */
export const LAUNCH_STEPS = [
  { from: 10, title: "Données", text: "Les bilans des banques" },
  { from: 25, title: "Scénario", text: "Les chocs au niveau choisi" },
  { from: 40, title: "Projection", text: "Chaque banque, année par année" },
  { from: 65, title: "Analyses", text: "Sensibilités, rupture, crédit, liquidité" },
] as const;

/** L'état de chaque étape : faites, celle en cours, celles qui attendent. */
export function stepStates(progress: number, status: JobStatus): StepState[] {
  if (status === "SUCCEEDED") {
    return LAUNCH_STEPS.map(() => "done");
  }
  const current = LAUNCH_STEPS.findLastIndex((step) => progress >= step.from);
  return LAUNCH_STEPS.map((_, index) => {
    if (index < current) {
      return "done";
    }
    return index === current || (current === -1 && index === 0) ? "current" : "waiting";
  });
}

interface SolvencyPath {
  code: string;
  start: number;
  values: number[];
}

/** Le test en trois chiffres (EXT-176) : banques testées, plus bas atteint, banques dans le rouge. */
export function runHeadline(
  banks: readonly { indicators: readonly SolvencyPath[]; worstZone: string }[],
): { count: number; lowestSolvency: number | null; redCount: number } {
  const lowests = banks.flatMap((bank) => {
    const solvency = bank.indicators.find((line) => line.code === "SOLVENCY_RATIO");
    return solvency === undefined ? [] : [Math.min(solvency.start, ...solvency.values)];
  });
  return {
    count: banks.length,
    lowestSolvency: lowests.length === 0 ? null : Math.min(...lowests),
    redCount: banks.filter((bank) => bank.worstZone === "RED").length,
  };
}
