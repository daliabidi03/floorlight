import { ASSET_CLASS_LABELS } from "@/features/markets/utils/labels";
import type {
  LimitUsageResponseKind,
  LimitUsageResponseSeverity,
  PreTradeCheckResponseLight,
} from "@/shared/lib/api/generated/core-api";
import type { AssetClass } from "@/shared/lib/api/generated/market-engine";

/** Ce que chaque type de limite encadre (RSK-03). */
export const LIMIT_KIND_LABELS: Record<LimitUsageResponseKind, string> = {
  MAX_POSITION_WEIGHT: "Part d'un instrument",
  MAX_ASSET_CLASS_WEIGHT: "Part d'une classe d'actifs",
  MAX_CURRENCY_WEIGHT: "Part exposée à une devise étrangère",
  MAX_DAILY_VAR: "VaR 95 % à 1 jour",
};

/** Cible de la règle générale de chaque type. */
const GENERAL_TARGETS: Record<LimitUsageResponseKind, string> = {
  MAX_POSITION_WEIGHT: "Chaque instrument",
  MAX_ASSET_CLASS_WEIGHT: "Chaque classe d'actifs",
  MAX_CURRENCY_WEIGHT: "Chaque devise étrangère",
  MAX_DAILY_VAR: "Tout le portefeuille",
};

export const SEVERITY_LABELS: Record<LimitUsageResponseSeverity, string> = {
  BLOCK: "Bloquante",
  WARN: "Alerte",
};

export const LIGHT_LABELS: Record<PreTradeCheckResponseLight, string> = {
  GREEN: "Feu vert",
  ORANGE: "Feu orange",
  RED: "Feu rouge",
};

/** « Chaque instrument », « KO », « Actions », « EUR ». */
export function limitTargetLabel(kind: LimitUsageResponseKind, target: string | null): string {
  if (target === null) {
    return GENERAL_TARGETS[kind];
  }
  if (kind === "MAX_ASSET_CLASS_WEIGHT" && target in ASSET_CLASS_LABELS) {
    return ASSET_CLASS_LABELS[target as AssetClass].plural;
  }
  return target;
}
