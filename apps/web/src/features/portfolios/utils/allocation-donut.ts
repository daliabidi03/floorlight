import { ASSET_CLASS_LABELS } from "@/features/markets/utils/labels";
import { CURRENCY_NAMES, formatAmount, type ReferenceCurrency } from "@/shared/i18n/currencies";
import { formatRate } from "@/shared/i18n/format";
import type { AllocationResponse } from "@/shared/lib/api/generated/core-api";
import type { AssetClass } from "@/shared/lib/api/generated/market-engine";
import type { DonutSlice } from "@/shared/ui/charts/DonutChart";

import { rayColorOf } from "./asset-class-rays";

/** Les liquidités, une part de la répartition comme les classes d'actifs. */
export const CASH = "CASH";

/** « Liquidités », ou le nom pluriel de la classe d'actifs (« Actions »). */
export function allocationClassLabel(key: string): string {
  return key === CASH ? "Liquidités" : ASSET_CLASS_LABELS[key as AssetClass].plural;
}

/** « Dollar américain (USD) », ou le code seul pour une devise sans nom connu. */
export function allocationCurrencyLabel(key: string): string {
  return key in CURRENCY_NAMES ? `${CURRENCY_NAMES[key as ReferenceCurrency]} (${key})` : key;
}

/**
 * Les parts de l'anneau « Répartition » (EXT-228) : une par classe d'actifs détenue, liquidités
 * comprises, au montant et à la part que calcule le serveur ; la couleur suit la classe (les mêmes
 * rayons que le spectre des portefeuilles), jamais son rang. Une part nulle n'a pas d'arc.
 */
export function allocationSlicesOf(
  allocation: AllocationResponse,
  currency: ReferenceCurrency,
): DonutSlice[] {
  return allocation.byAssetClass
    .filter((slice) => Number(slice.value) > 0)
    .map((slice, index) => ({
      key: slice.key,
      label: allocationClassLabel(slice.key),
      value: Number(slice.value),
      valueText: formatAmount(slice.value, currency),
      shareText: formatRate(slice.share, 1),
      colorRank: index,
      color: rayColorOf(slice.key),
    }));
}
