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
  { label: string; unit: string; min: number; max: number; glossaryCode?: GlossaryCode }
> = {
  spreadBps: {
    label: "Fourchette",
    unit: "points de base",
    min: 0,
    max: 500,
    glossaryCode: "bid-ask-spread",
  },
  commissionBps: {
    label: "Frais de courtage",
    unit: "points de base",
    min: 0,
    max: 200,
    glossaryCode: "brokerage-fee",
  },
  impactCoefficient: {
    label: "Coefficient d'impact",
    unit: "sans unité",
    min: 0,
    max: 5,
    glossaryCode: "slippage",
  },
  maxParticipation: {
    label: "Part du volume par passage",
    unit: "de 0 à 1",
    min: 0,
    max: 1,
    glossaryCode: "partial-fill",
  },
  defaultAnnualVolatility: {
    label: "Volatilité par défaut",
    unit: "annuelle, 0,25 = 25 %",
    min: 0,
    max: 3,
    glossaryCode: "volatility",
  },
  defaultDailyVolume: {
    label: "Volume quotidien par défaut",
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
