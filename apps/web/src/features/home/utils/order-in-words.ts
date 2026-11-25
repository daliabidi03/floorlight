import { LIGHT_LABELS } from "@/features/portfolios/utils/limit-labels";
import { formatMoney } from "@/shared/i18n/format";

import type { DemoOrderOutcome } from "../hooks/useDemoOrder";
import { DEMO_CURRENCY } from "./demo-order";

function usd(amount: string) {
  return formatMoney(amount, DEMO_CURRENCY);
}

/**
 * L'ordre en mots, avec les chiffres de l'API (alternative textuelle du chapitre). Le feu se dit
 * par son libellé (« feu vert »), jamais « feu feu vert » (EXT-241, V-32).
 */
export function orderInWords(outcome: DemoOrderOutcome | null): string {
  if (outcome === null) {
    return "aucun ordre passé pour l'instant.";
  }
  const { risk, execution, quantity } = outcome;
  const light = `${LIGHT_LABELS[risk.light].toLowerCase()} (score ${String(risk.score)} sur 100)`;
  if (execution === null) {
    return `achat de ${String(quantity)} actions : ${light}, l'ordre est bloqué par le contrôle du risque et n'est pas exécuté.`;
  }
  const { portfolio } = execution;
  return `achat de ${String(quantity)} actions : ${light} ; exécuté à ${usd(execution.executedPrice)}, dont ${usd(execution.spreadCost)} de fourchette, ${usd(execution.impactCost)} de glissement et ${usd(execution.commission)} de frais ; liquidités ${usd(portfolio.cashBefore)} → ${usd(portfolio.cashAfter)} ; P&L latent ${usd(portfolio.unrealizedPnl)}.`;
}
