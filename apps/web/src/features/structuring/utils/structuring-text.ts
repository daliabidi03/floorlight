import {
  LIMIT_KIND_LABELS,
  limitTargetLabel,
  thresholdText,
} from "@/features/portfolios/utils/limit-labels";
import type {
  ModelAllocationGroupResponseDimension,
  PolicyResponseStatus,
  PolicyRuleResponse,
} from "@/shared/lib/api/generated/core-api";

/** Les types de règle qu'une politique peut contenir (sans la VaR, qui n'est pas une répartition). */
export const POLICY_RULE_KINDS = [
  "MAX_POSITION_WEIGHT",
  "MAX_SECTOR_WEIGHT",
  "MAX_ZONE_WEIGHT",
  "MAX_ASSET_CLASS_WEIGHT",
  "MAX_CURRENCY_WEIGHT",
] as const;

export type PolicyRuleKind = (typeof POLICY_RULE_KINDS)[number];

export const POLICY_KIND_OPTIONS = POLICY_RULE_KINDS.map((kind) => ({
  value: kind,
  label: LIMIT_KIND_LABELS[kind],
}));

export const POLICY_STATUS_LABELS: Record<PolicyResponseStatus, string> = {
  PROPOSED: "À valider",
  APPROVED: "Validée",
  REJECTED: "Refusée",
};

export const DIMENSION_LABELS: Record<ModelAllocationGroupResponseDimension, string> = {
  SECTOR: "Secteur",
  ZONE: "Zone",
  ASSET_CLASS: "Classe",
  CURRENCY: "Devise",
  INSTRUMENT: "Instrument",
};

/** « Chaque secteur : 30 % au plus, avertissement ». */
export function policyRuleText(rule: PolicyRuleResponse): string {
  const kind = rule.kind as PolicyRuleKind;
  const nature = rule.severity === "BLOCK" ? "blocage" : "avertissement";
  return `${limitTargetLabel(kind, rule.target)} : ${thresholdText(rule.threshold)} au plus, ${nature}`;
}

const BASIS_POINTS_PER_UNIT = 10_000;
const BASIS_POINTS_PER_PERCENT = 100;

/**
 * Un pourcentage saisi (« 25 », « 12,5 ») en points de base entiers (2 500, 1 250) : les sommes
 * restent exactes. Vide ou illisible : null.
 */
export function percentToBasisPoints(text: string): number | null {
  const normalized = text.trim().replace(",", ".");
  if (normalized === "" || !/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return null;
  }
  return Math.round(Number(normalized) * BASIS_POINTS_PER_PERCENT);
}

/** 2 500 points de base → « 0.25 », la part que l'API attend. */
export function basisPointsToShare(basisPoints: number): string {
  return (basisPoints / BASIS_POINTS_PER_UNIT).toFixed(4);
}

/** Le total des parts saisies, en points de base ; une part illisible le rend inconnu. */
export function totalBasisPoints(percents: string[]): number | null {
  let total = 0;
  for (const percent of percents) {
    const basisPoints = percentToBasisPoints(percent);
    if (basisPoints === null) {
      return null;
    }
    total += basisPoints;
  }
  return total;
}

export const WHOLE_BASIS_POINTS = BASIS_POINTS_PER_UNIT;
