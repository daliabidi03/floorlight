/** Message de core-api sur /user/queue/orders : de quoi savoir quoi relire, sans montant. */
export interface OrderUpdateMessage {
  orderId: string;
  portfolioId: string;
  symbol: string;
  status: string;
}

/** Message WebSocket → mise à jour d'un ordre ; un message incomplet est ignoré. */
export function parseOrderMessage(body: string): OrderUpdateMessage | null {
  try {
    const message: unknown = JSON.parse(body);
    if (
      typeof message === "object" &&
      message !== null &&
      ["orderId", "portfolioId", "symbol", "status"].every((field) => field in message)
    ) {
      return message as OrderUpdateMessage;
    }
    return null;
  } catch {
    return null;
  }
}
