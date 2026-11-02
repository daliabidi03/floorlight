import type {
  OptionLegResponse,
  OptionStrategyEvaluationResponse,
} from "@/shared/lib/api/generated/market-engine";
import { type CurrencyCode, formatMoney } from "@/shared/i18n/format";

/** Échéances proposées, en jours calendaires (le modèle compte T = jours / 365). */
export const MATURITY_CHOICES = [
  { value: 7, label: "1 semaine" },
  { value: 30, label: "1 mois" },
  { value: 91, label: "3 mois" },
  { value: 182, label: "6 mois" },
  { value: 365, label: "1 an" },
] as const;

const LEG_NAMES: Record<OptionLegResponse["kind"], string> = {
  CALL: "Call",
  PUT: "Put",
  SHARES: "Action",
};

/** « Call vendu, prix d'exercice 73,64 USD » ; « Action achetée ». */
export function legLabel(leg: OptionLegResponse, currency: CurrencyCode): string {
  const isBought = leg.side === "LONG";
  if (leg.kind === "SHARES" || leg.strike === null) {
    return isBought ? "Action achetée" : "Action vendue";
  }
  const verb = isBought ? "acheté" : "vendu";
  return `${LEG_NAMES[leg.kind]} ${verb}, prix d'exercice ${formatMoney(leg.strike, currency)}`;
}

/** Ce que coûte la mise en place : un débit se paie, un crédit s'encaisse. */
export function setupCostText(setupCost: string, currency: CurrencyCode): string {
  const amount = Number(setupCost);
  if (amount < 0) {
    return `Vous encaissez ${formatMoney(-amount, currency)}`;
  }
  return `Vous payez ${formatMoney(amount, currency)}`;
}

export function limitText(amount: string | null, currency: CurrencyCode): string {
  return amount === null ? "Sans limite" : formatMoney(amount, currency);
}

export function breakevensText(breakevens: string[], currency: CurrencyCode): string {
  if (breakevens.length === 0) {
    return "Aucun";
  }
  return breakevens.map((price) => formatMoney(price, currency)).join(" et ");
}

/** La couverture en delta en toutes lettres : acheter ou vendre des actions, ou rien. */
export function deltaHedgeText(shares: number): string {
  if (shares === 0) {
    return "La position est déjà neutre : aucune action à acheter ni à vendre.";
  }
  const count = Math.abs(shares);
  const noun = count > 1 ? "actions" : "action";
  return shares > 0
    ? `Pour un delta nul, achetez ${String(count)} ${noun}.`
    : `Pour un delta nul, vendez ${String(count)} ${noun}.`;
}

/** Où la stratégie gagne à l'échéance, lu sur les seuils et sur les deux bouts de la courbe. */
function gainZoneText(
  result: Pick<OptionStrategyEvaluationResponse, "breakevens" | "curve">,
  currency: CurrencyCode,
): string {
  const [first, second] = result.breakevens.map((price) => formatMoney(price, currency));
  const gainsBelow = (result.curve[0]?.atExpiry ?? 0) > 0;
  const gainsAbove = (result.curve.at(-1)?.atExpiry ?? 0) > 0;
  if (first === undefined) {
    return gainsAbove ? "elle gagne quel que soit le cours" : "elle perd quel que soit le cours";
  }
  if (second === undefined) {
    return gainsAbove
      ? `elle gagne si le cours finit au-dessus de ${first}`
      : `elle gagne si le cours finit au-dessous de ${first}`;
  }
  return gainsBelow && gainsAbove
    ? `elle gagne si le cours finit au-dessous de ${first} ou au-dessus de ${second}`
    : `elle gagne si le cours finit entre ${first} et ${second}`;
}

/** Phrase « À retenir » du diagramme de gain et de perte, calculée sur le résultat. */
export function payoffTakeaway(
  result: Pick<
    OptionStrategyEvaluationResponse,
    "breakevens" | "curve" | "maxGain" | "maxLoss" | "strategy"
  >,
  currency: CurrencyCode,
): string {
  const zone = gainZoneText(result, currency);
  const worst =
    result.maxLoss === null ? "sans limite" : `au pire ${formatMoney(result.maxLoss, currency)}`;
  const best =
    result.maxGain === null ? "sans limite" : `au mieux ${formatMoney(result.maxGain, currency)}`;
  return `${result.strategy.name} : à l'échéance, ${zone} ; elle perd ${worst} et gagne ${best}.`;
}
