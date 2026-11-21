import { formatNumber, formatPercent, formatPoints, formatRate } from "@/shared/i18n/format";
import type {
  InstrumentSentimentResponse,
  TrendPredictionResponse,
  TrendModelResponse,
} from "@/shared/lib/api/generated/ai-service";
import type { FundamentalsResponse } from "@/shared/lib/api/generated/market-engine";

import { chosenScores, intervalText } from "@/features/predictions/utils/prediction-text";
import { formatSentiment } from "@/features/predictions/utils/sentiment-text";

import { formatMultiple, formatRatioPercent } from "./fundamentals";
import type { TechnicalReading } from "./technical-readings";

/** Ce qu'un aperçu d'onglet montre (EXT-230) : des chiffres, ou la raison de leur absence. */
export interface Preview {
  figures: { label: string; value: string }[];
  /** Pourquoi il n'y a pas de chiffre (donnée absente), dit tel quel ; null s'il y en a. */
  problem: string | null;
}

const NO_FIGURE = "—";
/** Trois chiffres au plus : l'aperçu résume, l'onglet détaille. */
const MAX_FIGURES = 3;

/** Les trois premiers indicateurs (RSI, moyennes mobiles, MACD), à leur dernière valeur. */
export function technicalPreviewOf(readings: readonly TechnicalReading[]): Preview {
  if (readings.length === 0) {
    return { figures: [], problem: "Pas encore assez de séances pour calculer les indicateurs." };
  }
  return {
    figures: readings.slice(0, MAX_FIGURES).map((reading) => ({
      label: reading.label,
      value: reading.values.map((item) => formatNumber(item.value, 2)).join(" / "),
    })),
    problem: null,
  };
}

/**
 * Deux ou trois chiffres des fondamentaux, selon la classe : PER, rendement du dividende et
 * exercice d'une action ; rendement actuariel, coupon et durée d'une obligation ; écarts de taux
 * et d'inflation d'une paire ; facteurs et rapports d'une matière première. Rien n'est calculé ici.
 */
export function fundamentalsPreviewOf(fundamentals: FundamentalsResponse): Preview {
  const { equity, bond, currencyPair, commodity } = fundamentals;
  if (equity !== null) {
    return {
      figures: [
        {
          label: "PER",
          value:
            equity.ratios.priceEarnings === null
              ? NO_FIGURE
              : formatMultiple(equity.ratios.priceEarnings),
        },
        {
          label: "Rendement du dividende",
          value:
            equity.ratios.dividendYield === null
              ? NO_FIGURE
              : formatRatioPercent(equity.ratios.dividendYield),
        },
        { label: "Exercice", value: String(equity.fiscalYear) },
      ],
      problem: null,
    };
  }
  if (bond !== null) {
    return {
      figures: [
        {
          label: "Rendement actuariel",
          value:
            bond.yieldToMaturity === null
              ? NO_FIGURE
              : formatRatioPercent(String(bond.yieldToMaturity)),
        },
        { label: "Échéance", value: `${formatNumber(bond.yearsToMaturity, 1)} ans` },
      ],
      problem: null,
    };
  }
  if (currencyPair !== null) {
    return {
      figures: [
        {
          label: "Écart de taux directeurs",
          value:
            currencyPair.policyRateDifferential === null
              ? NO_FIGURE
              : formatPoints(currencyPair.policyRateDifferential),
        },
        {
          label: "Écart d'inflation",
          value:
            currencyPair.inflationDifferential === null
              ? NO_FIGURE
              : formatPoints(currencyPair.inflationDifferential),
        },
      ],
      problem: null,
    };
  }
  if (commodity !== null) {
    return {
      figures: [
        { label: "Facteurs suivis", value: String(commodity.factors.length) },
        { label: "Rapports officiels", value: String(commodity.reports.length) },
      ],
      problem: null,
    };
  }
  return {
    figures: [],
    problem:
      fundamentals.accountsUnavailableReason ?? "Pas de fondamentaux publiés pour cet instrument.",
  };
}

/** Prévision sur l'horizon du modèle : variation, intervalle, prix attendu. */
export function predictionPreviewOf(prediction: TrendPredictionResponse): Preview {
  return {
    figures: [
      {
        label: `Variation prévue (${String(prediction.horizonSessions)} séances)`,
        value: formatPercent(prediction.expectedChange, 2),
      },
      {
        label: `Intervalle à ${formatRate(prediction.intervalLevel, 0)}`,
        value: intervalText(prediction),
      },
      {
        label: "Prix attendu",
        value: `${formatNumber(prediction.expectedPrice, 2)} ${prediction.currency}`,
      },
    ],
    problem: null,
  };
}

/** Le modèle bat-il la référence naïve ? null si la comparaison manque. */
export function beatsNaiveBaseline(model: TrendModelResponse): boolean | null {
  return chosenScores(model)?.beatsBaseline ?? null;
}

/** Score du dernier jour, moyenne sur 7 jours, nombre de titres analysés ce jour-là. */
export function sentimentPreviewOf(sentiment: InstrumentSentimentResponse): Preview {
  const last = sentiment.days.at(-1);
  if (last === undefined) {
    return { figures: [], problem: "Aucun titre analysé pour cet instrument." };
  }
  return {
    figures: [
      { label: "Score du jour", value: formatSentiment(last.score) },
      { label: "Moyenne sur 7 jours", value: formatSentiment(last.rollingScore) },
      { label: "Titres du jour", value: String(last.articles) },
    ],
    problem: null,
  };
}
