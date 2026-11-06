import { formatAmount, type ReferenceCurrency } from "@/shared/i18n/currencies";
import type { ProductResponse } from "@/shared/lib/api/generated/risk-lab";

/** Un montant, avec sa devise toujours explicite. */
export function moneyOf(value: number | string, currency: string): string {
  return formatAmount(value, currency as ReferenceCurrency);
}

/** Le plafond d'un produit, ou le fait qu'il n'en a pas. */
export function limitText(product: ProductResponse): string {
  return product.coverageLimit === null || product.coverageLimit === undefined
    ? "Sans plafond"
    : moneyOf(product.coverageLimit, product.currency);
}
