import { formatPercent } from "@/shared/i18n/format";
import type { ComparisonResponse, DecisionResponse } from "@/shared/lib/api/generated/ai-service";

const REFERENCE_NAMES: Record<string, string> = {
  BUY_AND_HOLD: "l'achat conservé",
  CROSSOVER: "le croisement de moyennes",
};

/** « À retenir » : l'agent face à ses deux références, sur le risque comme sur le rendement. */
export function comparisonTakeaway(comparison: ComparisonResponse[]): string | null {
  const [agent, ...references] = comparison;
  const best = [...references].sort((left, right) => right.totalReturn - left.totalReturn)[0];
  if (agent === undefined || best === undefined) {
    return null;
  }
  const verb = agent.totalReturn >= best.totalReturn ? "fait mieux que" : "fait moins bien que";
  const risk =
    agent.maxDrawdown < best.maxDrawdown
      ? "avec une baisse maximale plus faible"
      : "sans moins de risque";
  return `L'agent ${verb} ${REFERENCE_NAMES[best.code] ?? best.label} (${formatPercent(agent.totalReturn)} contre ${formatPercent(best.totalReturn)}), ${risk}.`;
}

/** Combien de décisions l'utilisateur a jugées, et avec combien il est d'accord. */
export function reviewSummary(decisions: DecisionResponse[]): string | null {
  const reviewed = decisions.filter((decision) => decision.review !== null);
  if (reviewed.length === 0) {
    return null;
  }
  const agreed = reviewed.filter((decision) => decision.review === "AGREE").length;
  return `Vous êtes d'accord avec ${String(agreed)} décision${agreed > 1 ? "s" : ""} sur ${String(reviewed.length)} jugée${reviewed.length > 1 ? "s" : ""}.`;
}

/** « 1 séance », « 120 séances ». */
export function sessionsText(count: number): string {
  return `${String(count)} séance${count > 1 ? "s" : ""}`;
}

export type JournalView = "changes" | "all";

/**
 * Les lignes du journal, la plus récente d'abord. « changes » ne garde que les séances où la
 * position change : acheter quand on est déjà investi ne change rien.
 */
export function journalRows(decisions: DecisionResponse[], view: JournalView): DecisionResponse[] {
  const shown =
    view === "all"
      ? decisions
      : decisions.filter(
          (decision, index) => decision.isInvested !== (decisions[index - 1]?.isInvested ?? false),
        );
  return [...shown].reverse();
}
