import { ORDER_TYPE_LABELS, SIDE_LABELS, SOURCE_LABELS } from "@/features/trading/utils/labels";
import type { ExecutionHistoryItemResponse } from "@/shared/lib/api/generated/core-api";
import { csvDecimal, toCsv } from "@/shared/lib/csv";

/**
 * Export CSV de l'historique (TRD-05) : une ligne par exécution, nombres lisibles par Excel en
 * français, dates en UTC au format ISO (sans ambiguïté, triables).
 */
export function historyCsv(
  items: ExecutionHistoryItemResponse[],
  portfolioNames: Map<string, string>,
): string {
  return toCsv(
    [
      { header: "Exécutée le (UTC)", value: (item) => item.executedAt },
      { header: "Portefeuille", value: (item) => portfolioNames.get(item.portfolioId) ?? "" },
      { header: "Instrument", value: (item) => item.symbol },
      { header: "Sens", value: (item) => SIDE_LABELS[item.side] },
      { header: "Type d'ordre", value: (item) => ORDER_TYPE_LABELS[item.orderType] },
      { header: "Origine", value: (item) => SOURCE_LABELS[item.source] },
      { header: "Quantité", value: (item) => csvDecimal(item.quantity) },
      { header: "Prix", value: (item) => csvDecimal(item.price) },
      { header: "Devise", value: (item) => item.currency },
      { header: "Montant", value: (item) => csvDecimal(item.notional) },
      { header: "Frais", value: (item) => csvDecimal(item.commission) },
    ],
    items,
  );
}
