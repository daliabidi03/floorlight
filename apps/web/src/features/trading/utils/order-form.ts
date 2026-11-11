import { z } from "zod";

import { decimalsOfStep, normalizeDecimalInput } from "@/shared/i18n/decimal-input";
import type {
  OrderPreviewResponse,
  PlaceOrderRequest,
  PreTradeCheckRequest,
} from "@/shared/lib/api/generated/core-api";

import { needsLimit, needsStop } from "./labels";
import { protectionProblems, protectionRequest } from "./protection-form";

/** Caractéristiques de l'instrument choisi, pour vérifier la saisie avant l'envoi. */
export interface TradingTerms {
  tickSize: string;
  lotSize: string;
}

const MAX_QUANTITY_DECIMALS = 8;
/** La raison d'un ordre tient en une phrase (core-api, `Order.MAX_NOTE_LENGTH`). */
export const MAX_NOTE_LENGTH = 280;

export const orderSchema = z.object({
  portfolioId: z.string().min(1, "Choisissez un portefeuille."),
  symbol: z.string().min(1, "Choisissez un instrument."),
  side: z.enum(["BUY", "SELL"]),
  orderType: z.enum(["MARKET", "LIMIT", "STOP", "STOP_LIMIT"]),
  quantity: z.string(),
  limitPrice: z.string(),
  stopPrice: z.string(),
  timeInForce: z.enum(["DAY", "GTC"]),
  // Protection d'un achat (RSK-03), facultative
  stopLossPrice: z.string(),
  takeProfitPrice: z.string(),
  trailingPercent: z.string(),
  // Pourquoi cet ordre (EXT-76), facultatif : envoyé avec l'ordre, jamais avec l'estimation
  note: z.string().max(MAX_NOTE_LENGTH, "Une raison tient en 280 caractères au plus."),
});
export type OrderValues = z.infer<typeof orderSchema>;

/** Vrai si `value` est un multiple de `step` (« 30 » de « 10 », « 250.05 » de « 0.01 »). */
function isMultipleOf(value: string, step: string): boolean {
  const scale = 10 ** Math.max(decimalsOfStep(step), decimalsOfStep(value));
  return Math.round(Number(value) * scale) % Math.round(Number(step) * scale) === 0;
}

/** Comment nommer le champ dans un message : « une quantité positive », « La quantité ». */
interface FieldWording {
  expected: string;
  subject: string;
}

const QUANTITY: FieldWording = { expected: "une quantité positive", subject: "La quantité" };
const LIMIT: FieldWording = { expected: "un cours limite positif", subject: "Le cours limite" };
const STOP: FieldWording = { expected: "un seuil positif", subject: "Le seuil" };

function decimalProblem(input: string, step: string, wording: FieldWording): string | null {
  const value = normalizeDecimalInput(input);
  if (!/^\d+(\.\d+)?$/.test(value) || Number(value) <= 0) {
    return `Indiquez ${wording.expected}, en chiffres.`;
  }
  if (!isMultipleOf(value, step)) {
    return `${wording.subject} doit être un multiple de ${step.replace(".", ",")}.`;
  }
  return null;
}

/**
 * Erreurs de saisie, vérifiées dans le navigateur avec les caractéristiques de l'instrument (le
 * serveur vérifie de nouveau) : quantité en lots entiers, cours au pas de cotation.
 */
export function orderProblems(
  values: OrderValues,
  terms: TradingTerms,
): Partial<Record<keyof OrderValues, string>> {
  const problems: Partial<Record<keyof OrderValues, string>> = {};
  const quantity = normalizeDecimalInput(values.quantity);
  if (decimalsOfStep(quantity) > MAX_QUANTITY_DECIMALS) {
    problems.quantity = `${String(MAX_QUANTITY_DECIMALS)} décimales au plus.`;
  } else {
    const problem = decimalProblem(values.quantity, terms.lotSize, QUANTITY);
    if (problem !== null) {
      problems.quantity = problem;
    }
  }
  if (needsLimit(values.orderType)) {
    const problem = decimalProblem(values.limitPrice, terms.tickSize, LIMIT);
    if (problem !== null) {
      problems.limitPrice = problem;
    }
  }
  if (needsStop(values.orderType)) {
    const problem = decimalProblem(values.stopPrice, terms.tickSize, STOP);
    if (problem !== null) {
      problems.stopPrice = problem;
    }
  }
  if (values.side === "BUY") {
    Object.assign(problems, protectionProblems(values));
  }
  return problems;
}

/** Corps de la requête : texte décimal, cours seulement pour les types qui en ont. */
export function toRequest(values: OrderValues): PlaceOrderRequest {
  return {
    portfolioId: values.portfolioId,
    symbol: values.symbol,
    side: values.side,
    orderType: values.orderType,
    quantity: normalizeDecimalInput(values.quantity),
    ...(needsLimit(values.orderType)
      ? { limitPrice: normalizeDecimalInput(values.limitPrice) }
      : {}),
    ...(needsStop(values.orderType) ? { stopPrice: normalizeDecimalInput(values.stopPrice) } : {}),
    timeInForce: values.timeInForce,
    ...(values.side === "BUY" ? protectionRequest(values) : {}),
  };
}

/** L'ordre envoyé : celui de l'estimation, plus sa raison si elle est écrite (EXT-76). */
export function toPlacedRequest(values: OrderValues): PlaceOrderRequest {
  const note = values.note.trim();
  return note === "" ? toRequest(values) : { ...toRequest(values), note };
}

/** Ce que le feu de risque évalue (RSK-01) : l'ordre et son prix, sans validité ni protection. */
export function riskRequest(values: OrderValues): PreTradeCheckRequest {
  const request = toRequest(values);
  return {
    portfolioId: request.portfolioId,
    symbol: request.symbol,
    side: request.side,
    quantity: request.quantity,
    ...(request.limitPrice === undefined ? {} : { limitPrice: request.limitPrice }),
    ...(request.stopPrice === undefined ? {} : { stopPrice: request.stopPrice }),
  };
}

/** Total estimé en devise de référence : le règlement et ses frais, connu dès que l'ordre s'exécuterait. */
export function estimatedTotal(preview: OrderPreviewResponse | null): number | null {
  const settlement = preview?.settlement ?? null;
  const fee = preview?.fee ?? null;
  return settlement === null || fee === null ? null : Number(settlement) + Number(fee);
}
