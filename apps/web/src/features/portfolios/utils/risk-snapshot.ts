import { formatAmount, type ReferenceCurrency } from "@/shared/i18n/currencies";
import { formatPlainNumber, formatRate } from "@/shared/i18n/format";
import type { RiskSnapshotResponse } from "@/shared/lib/api/generated/core-api";

type Moment = "before" | "after";

/** Un indicateur juste avant et juste après une exécution ; vide s'il n'a pas pu être mesuré. */
interface Change<Value> {
  before: Value | null;
  after: Value | null;
}

const SIDE_NOUNS = { BUY: "achat", SELL: "vente" } as const;

function share(value: string): string {
  return formatRate(value, 1);
}

/** Que des liquidités à ce moment-là : rien n'est exposé, donc aucun risque de marché. */
function isCashOnly(snapshot: RiskSnapshotResponse, moment: Moment): boolean {
  return Number(snapshot.exposure[moment]) === 0;
}

/** Une mesure vide : « aucune » si tout était en liquidités, sinon « non mesurée ». */
function momentText<Value>(
  snapshot: RiskSnapshotResponse,
  moment: Moment,
  value: Value | null,
  format: (value: Value) => string,
): string {
  if (value !== null) {
    return format(value);
  }
  return isCashOnly(snapshot, moment) ? "aucune" : "non mesurée";
}

/** « 0,0 % → 10,0 % » : un indicateur juste avant et juste après l'exécution. */
export function changeText<Value>(
  snapshot: RiskSnapshotResponse,
  change: Change<Value>,
  format: (value: Value) => string,
): string {
  return `${momentText(snapshot, "before", change.before, format)} → ${momentText(snapshot, "after", change.after, format)}`;
}

/** « achat de 10 AAPL » */
function orderPhrase(snapshot: RiskSnapshotResponse): string {
  return `${SIDE_NOUNS[snapshot.side]} de ${formatPlainNumber(snapshot.quantity)} ${snapshot.symbol}`;
}

/** « Achat de 10 AAPL » */
export function orderLabel(snapshot: RiskSnapshotResponse): string {
  const phrase = orderPhrase(snapshot);
  return phrase.charAt(0).toUpperCase() + phrase.slice(1);
}

/** VaR connue à ce moment-là, en montant ; nulle si tout était en liquidités. */
function knownVar(snapshot: RiskSnapshotResponse, moment: Moment): number | null {
  const amount = snapshot.varAmount[moment];
  if (amount !== null) {
    return Number(amount);
  }
  return isCashOnly(snapshot, moment) ? 0 : null;
}

/** Phrase « À retenir » : ce que le dernier ordre a fait au risque du portefeuille. */
export function lastOrderTakeaway(
  snapshot: RiskSnapshotResponse,
  currency: ReferenceCurrency,
): string {
  const order = orderPhrase(snapshot);
  const before = knownVar(snapshot, "before");
  const after = knownVar(snapshot, "after");
  if (before === null || after === null) {
    return `votre dernier ordre (${order}) fait passer la part placée sur les marchés de ${momentText(snapshot, "before", snapshot.exposure.before, share)} à ${momentText(snapshot, "after", snapshot.exposure.after, share)} ; sa VaR n'a pas pu être mesurée (historique trop court ou calcul indisponible).`;
  }
  if (after === before) {
    return `votre dernier ordre (${order}) ne change pas la VaR 95 % à 1 jour du portefeuille (${formatAmount(after, currency)}).`;
  }
  const verb = after > before ? "augmente" : "réduit";
  return `votre dernier ordre (${order}) ${verb} le risque du portefeuille : sa VaR 95 % à 1 jour passe de ${formatAmount(before, currency)} à ${formatAmount(after, currency)}.`;
}
