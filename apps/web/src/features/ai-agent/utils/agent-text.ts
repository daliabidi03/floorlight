import { formatPercent } from "@/shared/i18n/format";
import type { ComparisonResponse, DecisionResponse } from "@/shared/lib/api/generated/ai-service";

const REFERENCE_NAMES: Record<string, string> = {
  BUY_AND_HOLD: "qu'acheter et garder",
  CROSSOVER: "que le croisement de moyennes",
};

/** Le nom de chaque ligne en mots de tous les jours : « Achat conservé » se lit mal (EXT-250). */
const PLAIN_LABELS: Record<string, string> = { BUY_AND_HOLD: "Acheter et garder" };

export function comparisonLabel(line: ComparisonResponse): string {
  return PLAIN_LABELS[line.code] ?? line.label;
}

/**
 * L'agent fait-il au moins aussi bien que la meilleure de ses références, en rendement sur la
 * période de test ? La même règle que la phrase « À retenir » (« fait mieux que » ou « fait moins
 * bien que ») : un écran ne dit jamais l'un quand l'autre dit le contraire.
 */
export function beatsReferences(comparison: ComparisonResponse[]): boolean {
  const [agent, ...references] = comparison;
  const best = Math.max(...references.map((line) => line.totalReturn));
  return agent !== undefined && references.length > 0 && agent.totalReturn >= best;
}

/** « À retenir » : l'agent face à ses deux références, sur le risque comme sur le rendement. */
export function comparisonTakeaway(comparison: ComparisonResponse[]): string | null {
  const [agent, ...references] = comparison;
  const best = [...references].sort((left, right) => right.totalReturn - left.totalReturn)[0];
  if (agent === undefined || best === undefined) {
    return null;
  }
  const verb = agent.totalReturn >= best.totalReturn ? "fait mieux" : "fait moins bien";
  const risk =
    agent.maxDrawdown < best.maxDrawdown
      ? "avec une baisse maximale plus faible"
      : "sans moins de risque";
  return `L'agent ${verb} ${REFERENCE_NAMES[best.code] ?? `que ${best.label}`} (${formatPercent(agent.totalReturn)} contre ${formatPercent(best.totalReturn)}), ${risk}.`;
}

/**
 * Pourquoi un agent n'a rien acheté : la règle de sa récompense (F-AI-17), pas une panne. Un écran
 * à 0,0 % sans cette phrase laissait croire que l'agent ne marchait pas.
 */
export function noTradeReason(comparison: ComparisonResponse[]): string | null {
  const [agent] = comparison;
  if (agent === undefined || agent.trades > 0) {
    return null;
  }
  return "L'agent n'a rien acheté. Une baisse lui coûte autant qu'un gain lui rapporte : il a appris à rester à l'écart.";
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
  const shown = view === "all" ? decisions : positionChanges(decisions);
  return [...shown].reverse();
}

/**
 * Les séances où la position change, dans l'ordre : le journal par défaut et les repères du
 * graphique (EXT-233). Acheter quand on est déjà investi ne change rien.
 */
export function positionChanges(decisions: DecisionResponse[]): DecisionResponse[] {
  return decisions.filter(
    (decision, index) => decision.isInvested !== (decisions[index - 1]?.isInvested ?? false),
  );
}

/** Les régimes de baisse : leur règle prudente conseille d'alléger ou de rester en liquidités. */
const FALLING_REGIMES = new Set(["CALM_FALL", "AGITATED_FALL"]);
/** La moitié des séances : au-delà, l'agent est resté investi ; en deçà, il est resté dehors. */
const MOST_SESSIONS = 0.5;

/**
 * Vrai quand ce que l'agent a fait dans un régime contredit la règle prudente de ce régime
 * (EXT-236-R2, § 0.7) : la règle est un texte fixe de l'ai-service, pas ce que l'agent a appris.
 * En baisse, la règle dit d'alléger : la contredire, c'est rester investi plus de la moitié des
 * séances. En hausse, elle dit de rester investi : la contredire, c'est l'être moins de la moitié.
 */
export function contradictsRegimeRule(regime: string, exposure: number): boolean {
  return FALLING_REGIMES.has(regime) ? exposure > MOST_SESSIONS : exposure < MOST_SESSIONS;
}
