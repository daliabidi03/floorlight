import { type CurrencyCode, formatDate, formatMoney, formatPercent } from "@/shared/i18n/format";

import { intervalLabelOf } from "@/features/predictions/utils/prediction-text";

import type { AnalysisEntry, AnalysisSources, AnalysisType } from "./analysis-index";

/**
 * D'où vient une analyse (EXT-234) : calculée par un modèle d'IA de l'ai-service, lancée et réglée
 * par l'utilisateur, ou produite seule chaque semaine. Un calcul sans résultat (« Autre calcul »)
 * n'a pas d'origine connue : aucun badge plutôt qu'un badge faux.
 */
export type AnalysisOrigin = "AI" | "MANUAL" | "AUTOMATIC";

export const ORIGIN_LABELS: Record<AnalysisOrigin, { badge: string; label: string }> = {
  AI: { badge: "IA", label: "Calculée par un modèle d'IA" },
  MANUAL: { badge: "Manuelle", label: "Lancée et réglée par vous" },
  AUTOMATIC: { badge: "Automatique", label: "Produite chaque lundi" },
};

const ORIGINS: Record<AnalysisType, AnalysisOrigin | null> = {
  BACKTEST: "MANUAL",
  ROBUSTNESS: "MANUAL",
  PAIRS: "MANUAL",
  PREDICTION: "AI",
  ASSET_ANALYSIS: "AI",
  WEEKLY_REPORT: "AUTOMATIC",
  RECOMMENDATION: "AI",
  AGENT: "AI",
  STRESS_TEST: "MANUAL",
  ACTUARIAL: "MANUAL",
  OTHER: null,
};

/** La clé d'une ligne de l'historique : un identifiant n'est unique que dans son type. */
export function entryKeyOf(entry: AnalysisEntry): string {
  return `${entry.type}-${entry.id}`;
}

export function originOf(type: AnalysisType): AnalysisOrigin | null {
  return ORIGINS[type];
}

/** Les types dont l'instrument a une fiche : un seul symbole, coté. */
const INSTRUMENT_TYPES = new Set<AnalysisType>([
  "BACKTEST",
  "PREDICTION",
  "ASSET_ANALYSIS",
  "AGENT",
]);

/** Le symbole dont la fiche se rouvre depuis l'aperçu (EXT-230), ou null. */
export function instrumentPageOf(entry: AnalysisEntry): string | null {
  return INSTRUMENT_TYPES.has(entry.type) && entry.instrument !== null ? entry.instrument : null;
}

export interface PreviewFigure {
  label: string;
  value: string;
}

/** Un groupe de chiffres titré de l'aperçu (« Réglages », « Résultats »…). */
export interface PreviewGroup {
  title: string;
  figures: PreviewFigure[];
}

function money(value: string, currency: string): string {
  return formatMoney(value, currency as CurrencyCode);
}

function period(firstDay: string, lastDay: string): string {
  return `du ${formatDate(firstDay)} au ${formatDate(lastDay)}`;
}

/**
 * Les chiffres titrés de l'aperçu d'une analyse (EXT-234), lus dans les résumés que la page a déjà
 * reçus : aucune lecture de plus, aucun chiffre calculé ici. Un type dont le résumé ne porte pas de
 * chiffre (stress test, étude actuarielle, rapport…) n'en a pas : l'aperçu reste simple, et
 * « Rouvrir » mène au résultat complet.
 */
export function previewGroups(entry: AnalysisEntry, sources: AnalysisSources): PreviewGroup[] {
  switch (entry.type) {
    case "BACKTEST": {
      const backtest = sources.backtests?.find((item) => item.id === entry.id);
      if (backtest === undefined) {
        return [];
      }
      return [
        {
          title: "Réglages",
          figures: [
            { label: "Instrument", value: backtest.symbol },
            { label: "Période", value: period(backtest.firstDay, backtest.lastDay) },
            {
              label: "Capital de départ",
              value: money(backtest.initialCapital, backtest.currency),
            },
          ],
        },
        {
          title: "Rendement de chaque stratégie",
          figures: backtest.strategies.map((strategy) => ({
            label: strategy.name,
            value: formatPercent(strategy.totalReturn),
          })),
        },
      ];
    }
    case "PAIRS": {
      const pair = sources.pairs?.find((item) => item.id === entry.id);
      if (pair === undefined) {
        return [];
      }
      return [
        {
          title: "Réglages",
          figures: [
            { label: "Paire", value: `${pair.symbolA} / ${pair.symbolB}` },
            { label: "Période", value: period(pair.firstDay, pair.lastDay) },
            { label: "Capital de départ", value: money(pair.initialCapital, pair.currency) },
          ],
        },
        {
          title: "Résultats",
          figures: [
            { label: "Trading de paires", value: formatPercent(pair.pairsReturn) },
            { label: "Référence", value: formatPercent(pair.referenceReturn) },
          ],
        },
      ];
    }
    case "PREDICTION": {
      const analysis = sources.predictions?.find((item) => item.id === entry.id);
      if (analysis === undefined) {
        return [];
      }
      const { prediction } = analysis;
      return [
        // Le résultat d'abord, écrit en grands chiffres ; le cours de départ ensuite (EXT-241, partie D)
        {
          title: "Prévision",
          figures: [
            { label: "Variation attendue", value: formatPercent(prediction.expectedChange) },
            {
              label: intervalLabelOf(prediction),
              value: `${formatPercent(prediction.lowerChange)} à ${formatPercent(prediction.upperChange)}`,
            },
            { label: "Référence naïve", value: formatPercent(prediction.baselineChange) },
          ],
        },
        {
          title: "Au moment de l'analyse",
          figures: [
            { label: "Dernier cours", value: money(prediction.lastClose, prediction.currency) },
            { label: "Séance", value: formatDate(prediction.lastDay) },
            { label: "Horizon", value: `${String(prediction.horizonSessions)} séances` },
          ],
        },
        {
          title: "Modèle",
          figures: [
            { label: "Méthode retenue", value: prediction.model.chosenLabel },
            { label: "Version", value: String(prediction.model.version) },
            { label: "Entraîné le", value: formatDate(prediction.model.trainedAt) },
          ],
        },
      ];
    }
    case "AGENT": {
      const run = sources.agentRuns?.find((item) => item.id === entry.id);
      if (run === undefined) {
        return [];
      }
      return [
        {
          title: "Réglages",
          figures: [
            { label: "Méthode", value: run.algorithm },
            { label: "Période de test", value: period(run.testFirstDay, run.testLastDay) },
            { label: "Graine", value: String(run.seed) },
          ],
        },
        {
          title: "Rendement sur le test",
          figures: run.comparison.map((line) => ({
            label: line.label,
            value: formatPercent(line.totalReturn),
          })),
        },
      ];
    }
    default:
      return [];
  }
}
