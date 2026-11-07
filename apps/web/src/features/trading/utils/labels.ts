import type {
  OrderResponseOrderType,
  OrderResponseSide,
  OrderResponseSource,
  OrderResponseStatus,
  OrderResponseTimeInForce,
} from "@/shared/lib/api/generated/core-api";
import type { GlossaryCode } from "@/shared/lib/glossary";

export const SIDE_LABELS: Record<OrderResponseSide, string> = {
  BUY: "Achat",
  SELL: "Vente",
};

export const ORDER_TYPE_LABELS: Record<OrderResponseOrderType, string> = {
  MARKET: "Au marché",
  LIMIT: "À cours limité",
  STOP: "Stop",
  STOP_LIMIT: "Stop-limite",
};

export const ORDER_TYPE_GLOSSARY_CODES: Record<OrderResponseOrderType, GlossaryCode> = {
  MARKET: "market-order",
  LIMIT: "limit-order",
  STOP: "stop-order",
  STOP_LIMIT: "stop-limit-order",
};

export const TIME_IN_FORCE_LABELS: Record<OrderResponseTimeInForce, string> = {
  DAY: "Jour",
  GTC: "Jusqu'à annulation",
};

export const TIME_IN_FORCE_GLOSSARY_CODES: Record<OrderResponseTimeInForce, GlossaryCode> = {
  DAY: "day-order",
  GTC: "good-till-cancelled",
};

export const STATUS_LABELS: Record<OrderResponseStatus, string> = {
  PENDING: "En attente",
  PARTIALLY_FILLED: "Exécuté en partie",
  FILLED: "Exécuté",
  CANCELLED: "Annulé",
  REJECTED: "Refusé",
  EXPIRED: "Expiré",
};

/** Ordres que l'on peut encore modifier ou annuler. */
export function isActive(status: OrderResponseStatus): boolean {
  return status === "PENDING" || status === "PARTIALLY_FILLED";
}

/** Types qui demandent un cours limite, ou un seuil de déclenchement. */
export function needsLimit(type: OrderResponseOrderType): boolean {
  return type === "LIMIT" || type === "STOP_LIMIT";
}

export function needsStop(type: OrderResponseOrderType): boolean {
  return type === "STOP" || type === "STOP_LIMIT";
}

/** Qui a passé l'ordre : vous, une protection de la position (RSK-03) ou une stratégie (EXT-16). */
export const SOURCE_LABELS: Record<OrderResponseSource, string> = {
  MANUAL: "Passé par vous",
  STOP_LOSS: "Déclenché par le stop-loss",
  TAKE_PROFIT: "Déclenché par le take-profit",
  TRAILING_STOP: "Déclenché par le stop suiveur",
  STRATEGY: "Passé par une stratégie en direct",
};
