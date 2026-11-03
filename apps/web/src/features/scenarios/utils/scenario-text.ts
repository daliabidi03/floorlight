import type {
  ScenarioRunResponse,
  ScenarioRunSummaryResponse,
} from "@/shared/lib/api/generated/market-engine";
import { formatNumber, formatPercent, formatRate } from "@/shared/i18n/format";

/** « Départ » ; « Séance 6 sur 20 » ; « Terminée (20 séances) ». */
export function progressText(
  run: Pick<ScenarioRunResponse, "step" | "sessionCount" | "status">,
): string {
  if (run.status === "FINISHED") {
    return `Terminée (${String(run.sessionCount)} séances)`;
  }
  if (run.step === 0) {
    return `Départ, avant la séance 1 sur ${String(run.sessionCount)}`;
  }
  return `Séance ${String(run.step)} sur ${String(run.sessionCount)}`;
}

/** La liquidité d'une phase : « normale » ; « vendre coûte 8 fois plus cher ». */
export function liquidityText(factor: number): string {
  if (factor <= 1) {
    return "normale";
  }
  return `fourchette et impact × ${formatNumber(factor, factor % 1 === 0 ? 0 : 1)}, volume ÷ ${formatNumber(factor, factor % 1 === 0 ? 0 : 1)}`;
}

/** Le résultat d'une partie dans la liste : « Objectif tenu, +2,3 % », « En cours ». */
export function runOutcomeText(run: ScenarioRunSummaryResponse): string {
  if (run.status !== "FINISHED" || run.finalReturn === null) {
    return "En cours";
  }
  const outcome = run.isObjectiveMet === true ? "Objectif tenu" : "Objectif manqué";
  return `${outcome}, ${formatPercent(run.finalReturn)}`;
}

/** La phrase « À retenir » du débriefing, calculée sur ses chiffres. */
export function debriefTakeaway(debrief: NonNullable<ScenarioRunResponse["debrief"]>): string {
  const verdict = debrief.isObjectiveMet ? "Objectif tenu" : "Objectif manqué";
  return `${verdict} : vous finissez à ${formatPercent(debrief.totalReturn)}, avec une perte maximale de ${formatRate(debrief.maxDrawdown, 1)} depuis le plus haut ; l'investisseur passif finit à ${formatPercent(debrief.referenceReturn)} (${formatRate(debrief.referenceDrawdown, 1)} au pire).`;
}
