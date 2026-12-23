import type { ChartOrderLine } from "@/features/markets/utils/chart-orders";
import { formatPlainNumber } from "@/shared/i18n/format";
import type { OrderResponse } from "@/shared/lib/api/generated/core-api";

import { isActive, SIDE_LABELS } from "./labels";
import type { OrderValues } from "./order-form";

/** Le cours que l'on déplace sur le graphique : la limite, sinon le seuil pas encore déclenché. */
export function movablePrice(order: OrderResponse): string | null {
  return order.limitPrice ?? (order.isStopTriggered ? null : order.stopPrice);
}

/** Les ordres en attente de cet instrument qui portent un cours : ceux que le graphique montre. */
export function chartOrdersOf(orders: OrderResponse[] | null, symbol: string): OrderResponse[] {
  return (orders ?? []).filter(
    (order) => order.symbol === symbol && isActive(order.status) && movablePrice(order) !== null,
  );
}

/** « Achat 10 à 90,5 » : l'ordre en un coup d'œil. */
export function chartOrderLabel(order: OrderResponse): string {
  return `${SIDE_LABELS[order.side]} ${formatPlainNumber(order.quantity, 8)} à ${formatPlainNumber(movablePrice(order) ?? "0", 10)}`;
}

export function chartLineOf(order: OrderResponse): ChartOrderLine {
  return {
    id: order.id,
    price: movablePrice(order) ?? "0",
    title: `${SIDE_LABELS[order.side]} ${formatPlainNumber(order.quantity, 8)}`,
    side: order.side,
  };
}

/** Le cours cliqué dans le ticket : le seuil d'un ordre à seuil simple, sinon un ordre limite. */
export function withChartPrice(
  type: OrderValues["orderType"],
  price: string,
): Partial<Pick<OrderValues, "orderType" | "limitPrice" | "stopPrice">> {
  const typed = price.replace(".", ",");
  if (type === "STOP") {
    return { stopPrice: typed };
  }
  return type === "STOP_LIMIT" ? { limitPrice: typed } : { orderType: "LIMIT", limitPrice: typed };
}
