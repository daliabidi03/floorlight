import { describe, expect, it } from "vitest";

import type { OrderResponse, OrderResponseStatus } from "@/shared/lib/api/generated/core-api";

import { orderGroupOf, ordersOfGroup } from "./order-groups";

function order(id: string, status: OrderResponseStatus): OrderResponse {
  return { id, status } as OrderResponse;
}

describe("groupes du filtre des ordres (EXT-227)", () => {
  it("range chaque statut dans un seul groupe", () => {
    expect(orderGroupOf("PENDING")).toBe("ACTIVE");
    expect(orderGroupOf("PARTIALLY_FILLED")).toBe("ACTIVE");
    expect(orderGroupOf("FILLED")).toBe("FILLED");
    expect(orderGroupOf("CANCELLED")).toBe("STOPPED");
    expect(orderGroupOf("REJECTED")).toBe("STOPPED");
    expect(orderGroupOf("EXPIRED")).toBe("STOPPED");
  });

  it("garde tous les ordres sous « Tous » et seulement ceux du groupe ailleurs", () => {
    const orders = [order("a", "FILLED"), order("b", "PENDING"), order("c", "REJECTED")];
    expect(ordersOfGroup(orders, "ALL").map((item) => item.id)).toEqual(["a", "b", "c"]);
    expect(ordersOfGroup(orders, "ACTIVE").map((item) => item.id)).toEqual(["b"]);
    expect(ordersOfGroup(orders, "STOPPED").map((item) => item.id)).toEqual(["c"]);
  });
});
