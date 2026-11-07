import { formatAmount, type ReferenceCurrency } from "@/shared/i18n/currencies";
import { formatNumber, formatPercent, formatPlainNumber, formatRate } from "@/shared/i18n/format";
import type {
  DispositionResponse,
  MissingStopLossResponse,
  OvertradingResponse,
  PositionDebriefResponse,
} from "@/shared/lib/api/generated/core-api";

import { formatHoldingDuration } from "./holding";

/** Au-delà de cette part du gain avant frais, le débriefing le signale (règle F-EXT-05). */
const HIGH_FEE_SHARE = 0.3;
/** Un prix moyen peut tomber entre deux pas de cotation : quatre décimales suffisent à le lire. */
const PRICE_DECIMALS = 4;
const QUANTITY_DECIMALS = 8;

export type HabitVerdict = OvertradingResponse["verdict"];

const EXIT_SENTENCES: Record<PositionDebriefResponse["exitSource"], string> = {
  MANUAL: "Vous avez fermé la position vous-même.",
  STOP_LOSS: "Votre stop-loss l'a vendue automatiquement, ce qui a arrêté la baisse à ce niveau.",
  TAKE_PROFIT: "Votre take-profit l'a vendue automatiquement : le gain visé était atteint.",
  TRAILING_STOP: "Votre stop suiveur l'a vendue automatiquement quand le cours a reculé.",
  STRATEGY: "Votre stratégie en direct l'a vendue, selon ses règles.",
};

export const VERDICT_LABELS: Record<HabitVerdict, string> = {
  DETECTED: "À surveiller",
  NOT_DETECTED: "Rien à signaler",
  NOT_ENOUGH_DATA: "Pas encore assez de positions",
};

/** La clé qui relie une ligne du tableau des positions fermées à son débriefing. */
export function debriefKey(symbol: string, openedAt: string): string {
  return `${symbol}-${openedAt}`;
}

function amountOf(value: string, position: PositionDebriefResponse): string {
  return formatAmount(value, position.referenceCurrency as ReferenceCurrency);
}

/** L'histoire d'une position, en quatre phrases courtes, à partir de ses seuls chiffres. */
export function debriefStory(position: PositionDebriefResponse): string[] {
  const entry = formatPlainNumber(position.entryPrice, PRICE_DECIMALS);
  const exit = formatPlainNumber(position.exitPrice, PRICE_DECIMALS);
  const held = formatHoldingDuration(position.openedAt, position.closedAt);
  const move = Number(position.exitPrice) / Number(position.entryPrice) - 1;
  const realized = Number(position.realizedPnl);
  const outcome =
    realized === 0
      ? "La position finit à zéro"
      : `La position ${realized > 0 ? "rapporte" : "coûte"} ${amountOf(position.realizedPnl.replace("-", ""), position)}`;
  const quantity = formatPlainNumber(position.quantity, QUANTITY_DECIMALS);
  return [
    `Vous avez acheté ${quantity} ${position.symbol} à ${entry} ${position.currency} et revendu à ${exit} ${position.currency}, ${held} plus tard.`,
    `Entre ces deux prix moyens, le cours a varié de ${formatPercent(move)}.`,
    `${outcome}, après ${amountOf(position.fees, position)} de frais.`,
    EXIT_SENTENCES[position.exitSource],
  ];
}

/** Ce qu'il faut retenir de cette position ; rien si elle ne signale rien. */
export function debriefLessons(position: PositionDebriefResponse): string[] {
  const lessons: string[] = [];
  if (!position.hasStopLoss) {
    lessons.push("Aucun stop-loss ne la couvrait : rien n'aurait limité une forte baisse.");
  }
  const fees = Number(position.fees);
  const gross = Number(position.realizedPnl) + fees;
  if (gross > 0 && fees / gross >= HIGH_FEE_SHARE) {
    lessons.push(`Les frais ont pris ${formatRate(fees / gross, 0)} du gain avant frais.`);
  }
  return lessons;
}

function hoursText(hours: number): string {
  return hours >= 24 ? `${formatNumber(hours / 24, 1)} j` : `${formatNumber(hours, 1)} h`;
}

export function overtradingSentence(habit: OvertradingResponse): string {
  const count = habit.busiestWeek;
  const week = `Au plus ${String(count)} ${count > 1 ? "positions fermées" : "position fermée"} en 7 jours`;
  return habit.feeShare === null
    ? `${week}, et aucun gain pour mesurer le poids des frais.`
    : `${week}, et ${formatRate(habit.feeShare, 0)} des gains avant frais partis en frais.`;
}

export function dispositionSentence(habit: DispositionResponse): string {
  if (habit.gains === 0 || habit.losses === 0) {
    return `Gains : ${String(habit.gains)}, pertes : ${String(habit.losses)}. Il en faut au moins 3 de chaque.`;
  }
  return `Gains gardés ${hoursText(habit.gainHours)} en moyenne, pertes gardées ${hoursText(habit.lossHours)}.`;
}

export function missingStopLossSentence(habit: MissingStopLossResponse): string {
  return `${formatRate(habit.unprotectedShare, 0)} de vos positions fermées n'avaient aucun stop-loss.`;
}
