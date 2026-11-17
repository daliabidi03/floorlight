import { ASSET_CLASS_LABELS, SECTOR_LABELS, ZONE_LABELS } from "@/features/markets/utils/labels";
import { formatRate } from "@/shared/i18n/format";
import type {
  LimitUsageResponseKind,
  LimitUsageResponseLevel,
  PreTradeCheckResponseLight,
  RiskLimitResponseSeverity,
} from "@/shared/lib/api/generated/core-api";
import type { AssetClass, Sector } from "@/shared/lib/api/generated/market-engine";

/** Ce que chaque type de limite encadre (RSK-03). */
export const LIMIT_KIND_LABELS: Record<LimitUsageResponseKind, string> = {
  MAX_POSITION_WEIGHT: "Part d'un instrument",
  MAX_ASSET_CLASS_WEIGHT: "Part d'une classe d'actifs",
  MAX_CURRENCY_WEIGHT: "Part exposée à une devise étrangère",
  MAX_DAILY_VAR: "VaR 95 % à 1 jour",
  MAX_SECTOR_WEIGHT: "Part d'un secteur",
  MAX_ZONE_WEIGHT: "Part d'une zone géographique",
};

/** Cible de la règle générale de chaque type. */
const GENERAL_TARGETS: Record<LimitUsageResponseKind, string> = {
  MAX_POSITION_WEIGHT: "Chaque instrument",
  MAX_ASSET_CLASS_WEIGHT: "Chaque classe d'actifs",
  MAX_CURRENCY_WEIGHT: "Chaque devise étrangère",
  MAX_DAILY_VAR: "Tout le portefeuille",
  MAX_SECTOR_WEIGHT: "Chaque secteur",
  MAX_ZONE_WEIGHT: "Chaque zone géographique",
};

/** Nature d'un seuil (ADR-012 D21). */
export const SEVERITY_LABELS: Record<RiskLimitResponseSeverity, string> = {
  BLOCK: "Blocage",
  WARN: "Avertissement",
};

/** Seuil franchi par une part, après l'ordre envisagé. */
export const LEVEL_LABELS: Record<LimitUsageResponseLevel, string> = {
  BELOW: "sous les seuils",
  WARNING: "au-delà de l'avertissement",
  BLOCKING: "au-delà du blocage",
};

export const LIGHT_LABELS: Record<PreTradeCheckResponseLight, string> = {
  GREEN: "Feu vert",
  ORANGE: "Feu orange",
  RED: "Feu rouge",
};

/** Un seuil en pourcentage, avec ses seules décimales utiles : « 40 % », « 2,5 % ». */
export function thresholdText(threshold: string): string {
  const percent = Number((Number(threshold) * 100).toFixed(2));
  return formatRate(threshold, Number.isInteger(percent) ? 0 : 2);
}

/** « avertissement au-delà de 40 % · blocage au-delà de 60 % » (ADR-012 D21). */
export function thresholdsText(warning: string | null, blocking: string | null): string {
  return [
    warning === null ? null : `avertissement au-delà de ${thresholdText(warning)}`,
    blocking === null ? null : `blocage au-delà de ${thresholdText(blocking)}`,
  ]
    .filter((part) => part !== null)
    .join(" · ");
}

/** « Chaque instrument », « KO », « Actions », « EUR », « Énergie », « Europe ». */
export function limitTargetLabel(kind: LimitUsageResponseKind, target: string | null): string {
  if (target === null) {
    return GENERAL_TARGETS[kind];
  }
  if (kind === "MAX_ASSET_CLASS_WEIGHT" && target in ASSET_CLASS_LABELS) {
    return ASSET_CLASS_LABELS[target as AssetClass].plural;
  }
  if (kind === "MAX_SECTOR_WEIGHT" && target in SECTOR_LABELS) {
    return SECTOR_LABELS[target as Sector];
  }
  if (kind === "MAX_ZONE_WEIGHT" && target in ZONE_LABELS) {
    return ZONE_LABELS[target as keyof typeof ZONE_LABELS];
  }
  return target;
}
