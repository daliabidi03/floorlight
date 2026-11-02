import type { ExecutionParametersResponse } from "@/shared/lib/api/generated/market-engine";
import type { GlossaryCode } from "@/shared/lib/glossary";

export type ExecutionField =
  | "spreadBps"
  | "commissionBps"
  | "impactCoefficient"
  | "maxParticipation"
  | "defaultAnnualVolatility"
  | "defaultDailyVolume";

/** Chaque coût : libellé, unité, bornes (les mêmes que market-engine) et bulle du glossaire. */
export const EXECUTION_FIELDS: Record<
  ExecutionField,
  {
    label: string;
    /** Ce que le réglage change, en une phrase (ADR-022 D11). */
    explanation: string;
    unit: string;
    min: number;
    max: number;
    glossaryCode?: GlossaryCode;
  }
> = {
  spreadBps: {
    label: "Fourchette",
    explanation: "Écart entre prix d'achat et prix de vente : chaque ordre en paie la moitié.",
    unit: "points de base",
    min: 0,
    max: 500,
    glossaryCode: "bid-ask-spread",
  },
  commissionBps: {
    label: "Frais de courtage",
    explanation: "Frais du courtier, proportionnels au montant de l'ordre.",
    unit: "points de base",
    min: 0,
    max: 200,
    glossaryCode: "brokerage-fee",
  },
  impactCoefficient: {
    label: "Coefficient d'impact",
    explanation:
      "Glissement d'un gros ordre : il croît comme la racine carrée de sa part du volume.",
    unit: "sans unité",
    min: 0,
    max: 5,
    glossaryCode: "slippage",
  },
  maxParticipation: {
    label: "Part du volume par passage",
    explanation:
      "Part du volume quotidien qu'un ordre peut prendre en un passage ; le reste attend.",
    unit: "part, 0,05 = 5 %",
    min: 0,
    max: 1,
    glossaryCode: "partial-fill",
  },
  defaultAnnualVolatility: {
    label: "Volatilité par défaut",
    explanation: "Volatilité prise pour le glissement quand l'instrument n'a pas la sienne.",
    unit: "annuelle, 0,25 = 25 %",
    min: 0,
    max: 3,
    glossaryCode: "volatility",
  },
  defaultDailyVolume: {
    label: "Volume quotidien par défaut",
    explanation: "Volume quotidien pris quand l'instrument n'en publie pas, comme une devise.",
    unit: "unités par jour",
    min: 0,
    max: 1e15,
    glossaryCode: "volume",
  },
};

export const EXECUTION_FIELD_ORDER: ExecutionField[] = [
  "spreadBps",
  "commissionBps",
  "impactCoefficient",
  "maxParticipation",
  "defaultAnnualVolatility",
  "defaultDailyVolume",
];

/** Les valeurs par défaut du modèle d'exécution, rétablies par « Réinitialiser ». */
export function defaultsOf(
  parameters: ExecutionParametersResponse,
): Record<ExecutionField, string> {
  return {
    spreadBps: parameters.defaults.spreadBps,
    commissionBps: parameters.defaults.commissionBps,
    impactCoefficient: parameters.defaults.impactCoefficient,
    maxParticipation: parameters.defaults.maxParticipation,
    defaultAnnualVolatility: parameters.defaults.defaultAnnualVolatility,
    defaultDailyVolume: parameters.defaults.defaultDailyVolume,
  };
}

export function valuesOf(parameters: ExecutionParametersResponse): Record<ExecutionField, string> {
  return {
    spreadBps: parameters.spreadBps,
    commissionBps: parameters.commissionBps,
    impactCoefficient: parameters.impactCoefficient,
    maxParticipation: parameters.maxParticipation,
    defaultAnnualVolatility: parameters.defaultAnnualVolatility,
    defaultDailyVolume: parameters.defaultDailyVolume,
  };
}
