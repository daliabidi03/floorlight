/**
 * Budget de régression du temps de réponse de l'API (NFR-01, ADR-004 §4 ter) : le 95e centile de
 * chaque lecture ne doit pas augmenter de plus de 30 % par rapport au relevé de référence, pris en
 * CI sur la même machine que les contrôles (comparer un poste et le runner n'aurait pas de sens).
 */

/** Hausse permise par rapport à la référence : 30 % (décision de l'utilisateur du 29/10/2026). */
export const RELATIVE_BUDGET = 0.3;

/**
 * En dessous de cet écart, une différence est du bruit de mesure : deux exécutions du même code sur
 * le runner partagé diffèrent déjà de cet ordre (ADR-004 §4 ter). Sans ce plancher, une lecture de
 * 30 ms échouerait pour 10 ms de plus.
 */
export const NOISE_FLOOR_MS = 20;

/** Une lecture mesurée : médiane, 95e centile et maximum, en millisecondes. */
export interface LatencyLine {
  path: string;
  p50: number;
  p95: number;
  max: number;
}

/** Relevé de référence, enregistré depuis le rapport d'une exécution de la CI. */
export interface LatencyReference {
  environment: string;
  runId: number;
  commit: string;
  recordedAt: string;
  overallP95: number;
  report: LatencyLine[];
}

/** Une lecture face à sa référence ; sans référence (lecture nouvelle), seul le seuil de 300 ms vaut. */
export interface BudgetCheck {
  path: string;
  p95: number;
  referenceP95: number | null;
  limit: number | null;
  isWithinBudget: boolean;
}

/** Le plus haut 95e centile permis : +30 % de la référence, et jamais moins que le plancher de bruit. */
export function budgetLimit(referenceP95: number): number {
  return Math.max(Math.round(referenceP95 * (1 + RELATIVE_BUDGET)), referenceP95 + NOISE_FLOOR_MS);
}

function checkOne(path: string, p95: number, referenceP95: number | undefined): BudgetCheck {
  if (referenceP95 === undefined) {
    return { path, p95, referenceP95: null, limit: null, isWithinBudget: true };
  }
  const limit = budgetLimit(referenceP95);
  return { path, p95, referenceP95, limit, isWithinBudget: p95 <= limit };
}

/** Chaque lecture, puis l'ensemble (« toutes les lectures »), face au relevé de référence. */
export function checkBudget(
  report: LatencyLine[],
  overallP95: number,
  reference: LatencyReference,
): BudgetCheck[] {
  const referenceByPath = new Map(reference.report.map((line) => [line.path, line.p95]));
  return [
    ...report.map((line) => checkOne(line.path, line.p95, referenceByPath.get(line.path))),
    checkOne("toutes les lectures", overallP95, reference.overallP95),
  ];
}

/** « /api/v1/me : 95e centile 140 ms, référence 98 ms, budget 128 ms » */
export function budgetMessage(check: BudgetCheck): string {
  return `${check.path} : 95e centile ${String(check.p95)} ms, référence ${String(check.referenceP95)} ms, budget ${String(check.limit)} ms`;
}
