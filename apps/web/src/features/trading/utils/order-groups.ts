import type { OrderResponse, OrderResponseStatus } from "@/shared/lib/api/generated/core-api";

/** Les groupes du filtre des ordres (EXT-227) : « tous », puis un groupe par issue d'un ordre. */
export type OrderGroup = "ALL" | "ACTIVE" | "FILLED" | "STOPPED";

/** Libellés de 3 mots au plus (règle n° 1) ; « Arrêtés » : annulés, refusés ou expirés. */
export const ORDER_GROUP_LABELS: Record<OrderGroup, string> = {
  ALL: "Tous",
  ACTIVE: "En cours",
  FILLED: "Exécutés",
  STOPPED: "Arrêtés",
};

export const ORDER_GROUPS: readonly OrderGroup[] = ["ALL", "ACTIVE", "FILLED", "STOPPED"];

/** Le groupe d'un statut : en cours (en attente, partiellement exécuté), exécuté, ou arrêté. */
export function orderGroupOf(status: OrderResponseStatus): Exclude<OrderGroup, "ALL"> {
  switch (status) {
    case "PENDING":
    case "PARTIALLY_FILLED":
      return "ACTIVE";
    case "FILLED":
      return "FILLED";
    case "CANCELLED":
    case "REJECTED":
    case "EXPIRED":
      return "STOPPED";
  }
}

/** Les ordres d'un groupe, dans leur ordre d'origine. */
export function ordersOfGroup(
  orders: readonly OrderResponse[],
  group: OrderGroup,
): OrderResponse[] {
  return group === "ALL"
    ? [...orders]
    : orders.filter((order) => orderGroupOf(order.status) === group);
}
